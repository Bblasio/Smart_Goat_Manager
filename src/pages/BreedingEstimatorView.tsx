import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import {
  Calendar,
  Sparkles,
  Heart,
  Activity,
  ShieldCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Info,
  ArrowRight,
  Plus,
  Sliders,
  ChevronRight,
  Save,
  Lock,
  Baby,
  Dna,
  Check,
  Eye,
  Trash2,
  Edit2,
  X,
  RefreshCw,
  Bell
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
import { GoatKidIcon } from '../components/GoatKidIcon';
import { DoeFlushingBuckConditioning } from '../components/DoeFlushingBuckConditioning';

interface BreedPreset {
  name: string;
  defaultGestation: number;
  description: string;
}

const BREED_PRESETS: BreedPreset[] = [
  { name: 'Boer (Meat)', defaultGestation: 150, description: 'Standard meat goat gestation (148-152 days)' },
  { name: 'Galla / Boran', defaultGestation: 150, description: 'Hardy indigenous pastoral breed' },
  { name: 'Saanen (Dairy)', defaultGestation: 151, description: 'High-yield dairy goat gestation' },
  { name: 'Alpine (Dairy)', defaultGestation: 150, description: 'Cold-hardy commercial dairy doe' },
  { name: 'Toggenburg', defaultGestation: 151, description: 'Swiss dairy breed gestation' },
  { name: 'Nubian / Anglo-Nubian', defaultGestation: 150, description: 'Dual-purpose high butterfat doe' },
  { name: 'East African Dwarf / Pygmy', defaultGestation: 145, description: 'Shorter gestation period (143-147 days)' },
];

export type BreedingTab = 'pre_breeding' | 'mating_breeding' | 'pregnancy_kidding';

interface BreedingEstimatorViewProps {
  onNavigate?: (view: AppView, subTab?: string) => void;
  initialTab?: BreedingTab;
}

export const BreedingEstimatorView: React.FC<BreedingEstimatorViewProps> = ({ onNavigate, initialTab }) => {
  const {
    goats,
    breeding,
    health,
    kidGrowthRecords,
    addBreeding,
    updateBreeding,
    deleteBreeding,
    addHealth
  } = useFarm();

  // Tab 1: Synchronized Doe Flushing & Buck Conditioning records
  const [doeRecords, setDoeRecords] = useState<DoeFlushingRecord[]>(() => {
    try {
      const doeSaved = localStorage.getItem('sgm_doe_flushing_records');
      if (doeSaved) return JSON.parse(doeSaved);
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

  const [buckRecords, setBuckRecords] = useState<BuckConditioningRecord[]>(() => {
    try {
      const buckSaved = localStorage.getItem('sgm_buck_conditioning_records');
      if (buckSaved) return JSON.parse(buckSaved);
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
          created_at: new Date().toISOString(),
        },
      ];
    }
    return [];
  });

  // Save to localStorage when updated
  useEffect(() => {
    try {
      localStorage.setItem('sgm_doe_flushing_records', JSON.stringify(doeRecords));
    } catch {}
  }, [doeRecords]);

  useEffect(() => {
    try {
      localStorage.setItem('sgm_buck_conditioning_records', JSON.stringify(buckRecords));
    } catch {}
  }, [buckRecords]);

  // Live counts for summary strip
  const [preBreedingCounts, setPreBreedingCounts] = useState<{ doeFlushingCount: number; buckConditioningCount: number }>({
    doeFlushingCount: doeRecords.filter(r => r.status === 'Ongoing').length,
    buckConditioningCount: buckRecords.filter(r => r.breeding_readiness === 'Conditioning').length,
  });

  useEffect(() => {
    const doeCount = doeRecords.filter(r => r.status === 'Ongoing').length;
    const buckCount = buckRecords.filter(r => r.breeding_readiness === 'Conditioning').length;
    setPreBreedingCounts({ doeFlushingCount: doeCount, buckConditioningCount: buckCount });
  }, [doeRecords, buckRecords]);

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

  // All active does enrolled in Doe Flushing
  const allFlushingDoes = useMemo(() => {
    const activeFemaleGoats = goats.filter(g => g.gender === 'Female' && g.status === 'Active');
    const flushingTags = new Set(doeRecords.map(r => r.doe_tag.trim().toUpperCase()));
    return activeFemaleGoats.filter(d => flushingTags.has(d.tag_number.trim().toUpperCase()));
  }, [goats, doeRecords]);

  // Available does awaiting mating: active flushing does that are NOT yet moved to the mating roster
  const availableFlushingDoes = useMemo(() => {
    return allFlushingDoes.filter(d => !matedDoeTags.has(d.tag_number.trim().toUpperCase()));
  }, [allFlushingDoes, matedDoeTags]);

  // All active female does available for mating (prioritizes flushing does, but includes all active does so mating is never blocked)
  const availableDoesForMating = useMemo(() => {
    const activeFemaleGoats = goats.filter(g => g.gender === 'Female' && (g.status === 'Active' || !g.status || g.status.toLowerCase() === 'active'));
    const unMatedDoes = activeFemaleGoats.filter(d => !matedDoeTags.has(d.tag_number.trim().toUpperCase()));
    const flushingTags = new Set(doeRecords.map(r => r.doe_tag.trim().toUpperCase()));
    return [...unMatedDoes].sort((a, b) => {
      const aFlush = flushingTags.has(a.tag_number.trim().toUpperCase()) ? 1 : 0;
      const bFlush = flushingTags.has(b.tag_number.trim().toUpperCase()) ? 1 : 0;
      return bFlush - aFlush;
    });
  }, [goats, matedDoeTags, doeRecords]);

  // When inputting mating: conditioning bucks prioritized, and includes all active bucks so mating is never blocked
  const conditioningBucks = useMemo(() => {
    const activeMaleGoats = goats.filter(g => (g.gender === 'Male' || (g as any).sex === 'Male') && (g.status === 'Active' || !g.status || g.status.toLowerCase() === 'active'));
    const conditioningTags = new Set(buckRecords.map(r => r.buck_tag.trim().toUpperCase()));
    return activeMaleGoats.filter(b => conditioningTags.has(b.tag_number.trim().toUpperCase()));
  }, [goats, buckRecords]);

  const availableBucksForMating = useMemo(() => {
    const activeMaleGoats = goats.filter(g => (g.gender === 'Male' || (g as any).sex === 'Male') && (g.status === 'Active' || !g.status || g.status.toLowerCase() === 'active'));
    const conditioningTags = new Set(buckRecords.map(r => r.buck_tag.trim().toUpperCase()));
    return [...activeMaleGoats].sort((a, b) => {
      const aCond = conditioningTags.has(a.tag_number.trim().toUpperCase()) ? 1 : 0;
      const bCond = conditioningTags.has(b.tag_number.trim().toUpperCase()) ? 1 : 0;
      return bCond - aCond;
    });
  }, [goats, buckRecords]);

  // Main 3 Tabs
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
          shortTitle: 'Pre-Breeding',
          title: 'Pre-Breeding Preparation',
          description: 'Track doe flushing and buck conditioning before the breeding period.',
        };
      case 'mating_breeding':
        return {
          shortTitle: 'Mating & Breeding',
          title: 'Mating & Breeding',
          description: 'Track actual mating events and pending conception. A mated doe remains here until pregnancy is confirmed.',
        };
      case 'pregnancy_kidding':
        return {
          shortTitle: 'Pregnancy & Kidding',
          title: 'Pregnancy & Kidding',
          description: 'Only animals whose pregnancy has been confirmed move here. Monitor countdowns through delivery.',
        };
    }
  }, [activeBreedingTab]);

  // Tab 2 Mating Form States
  const [calculationMode, setCalculationMode] = useState<'mating_date' | 'health_record'>('mating_date');
  const [selectedDoeTag, setSelectedDoeTag] = useState<string>('');
  const [selectedSireTag, setSelectedSireTag] = useState<string>('');

  const [matingDate, setMatingDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [matingMethod, setMatingMethod] = useState<MatingMethod>('Natural');
  const [confirmationDate, setConfirmationDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const [gestationDays, setGestationDays] = useState<number>(150);
  const [selectedBreedPreset, setSelectedBreedPreset] = useState<string>('Boer (Meat)');

  // Health record mode states
  const [selectedHealthRecordId, setSelectedHealthRecordId] = useState<string>('');
  const [fetalAgeDays, setFetalAgeDays] = useState<number>(60);
  const [checkupDate, setCheckupDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );

  // Tab 2 Mated Table Filter
  const [matingTableFilter, setMatingTableFilter] = useState<'awaiting' | 'all' | 'confirmed' | 'failed'>('awaiting');

  // Tab 3 Confirmed Pregnancy Filter
  const [pregnancyTabFilter, setPregnancyTabFilter] = useState<'active' | 'delivered'>('active');

  // Save feedback state
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Kidding & delivery state
  const [selectedBreedingForDelivery, setSelectedBreedingForDelivery] = useState<BreedingRecord | null>(null);

  // Milestone Modal State
  const [selectedMilestoneRecord, setSelectedMilestoneRecord] = useState<BreedingRecord | null>(null);

  // Keep selectedSireTag in sync with available bucks
  useEffect(() => {
    if (availableBucksForMating.length > 0) {
      if (!selectedSireTag || !availableBucksForMating.some(b => b.tag_number.toUpperCase() === selectedSireTag.toUpperCase())) {
        setSelectedSireTag(availableBucksForMating[0].tag_number);
      }
    } else {
      setSelectedSireTag('');
    }
  }, [availableBucksForMating, selectedSireTag]);

  // Keep selectedDoeTag in sync with available does
  useEffect(() => {
    if (availableDoesForMating.length > 0) {
      if (!selectedDoeTag || !availableDoesForMating.some(d => d.tag_number.toUpperCase() === selectedDoeTag.toUpperCase())) {
        setSelectedDoeTag(availableDoesForMating[0].tag_number);
      }
    } else {
      setSelectedDoeTag('');
    }
  }, [availableDoesForMating, selectedDoeTag]);

  // Filter health records that have pregnancy checkups
  const pregnancyHealthRecords = health.filter(
    h => h.is_pregnant || h.checkup_type === 'Pregnancy Check' || h.condition.toLowerCase().includes('pregnant')
  );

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

    const relatedHealth = health.find(h => h.goat_id === doeTag && (h.is_pregnant || h.checkup_type === 'Pregnancy Check'));
    if (relatedHealth) {
      setSelectedHealthRecordId(relatedHealth.id);
      if (relatedHealth.fetal_age_days) setFetalAgeDays(relatedHealth.fetal_age_days);
      if (relatedHealth.checkup_date) setCheckupDate(relatedHealth.checkup_date);
      if (relatedHealth.custom_gestation_days) setGestationDays(relatedHealth.custom_gestation_days);
    }
  };

  // Handle health record selection
  const handleHealthRecordSelect = (recId: string) => {
    setSelectedHealthRecordId(recId);
    const rec = health.find(h => h.id === recId);
    if (rec) {
      setSelectedDoeTag(rec.goat_id);
      setCheckupDate(rec.checkup_date);
      if (rec.fetal_age_days) setFetalAgeDays(rec.fetal_age_days);
      if (rec.custom_gestation_days) setGestationDays(rec.custom_gestation_days);
    }
  };

  // Compute Conception & Kidding Dates for live estimator
  let effectiveConceptionDate: Date;
  if (calculationMode === 'mating_date') {
    effectiveConceptionDate = new Date(matingDate || Date.now());
  } else {
    const chk = new Date(checkupDate || Date.now());
    effectiveConceptionDate = new Date(chk.getTime() - fetalAgeDays * 24 * 60 * 60 * 1000);
  }

  const kiddingTargetDate = new Date(
    effectiveConceptionDate.getTime() + gestationDays * 24 * 60 * 60 * 1000
  );

  const kiddingWindowStart = new Date(
    kiddingTargetDate.getTime() - 3 * 24 * 60 * 60 * 1000
  );
  const kiddingWindowEnd = new Date(
    kiddingTargetDate.getTime() + 3 * 24 * 60 * 60 * 1000
  );

  const today = new Date();
  const daysElapsed = Math.max(
    0,
    Math.floor((today.getTime() - effectiveConceptionDate.getTime()) / (1000 * 60 * 60 * 24))
  );
  const daysRemaining = Math.max(
    0,
    Math.ceil((kiddingTargetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  );
  const progressPercent = Math.min(100, Math.round((daysElapsed / gestationDays) * 100));

  // Save to Breeding Records handler
  const handleSaveToBreeding = async () => {
    if (!selectedDoeTag || !selectedSireTag) return;

    const formattedKiddingDate = kiddingTargetDate.toISOString().split('T')[0];
    const formattedConceptionDate = effectiveConceptionDate.toISOString().split('T')[0];

    const cleanDoe = selectedDoeTag.trim().toUpperCase();
    const cleanSire = selectedSireTag.trim().toUpperCase();

    const selectedDoe = goats.find(g => g.tag_number.toUpperCase() === cleanDoe);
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

    if (existing) {
      await updateBreeding(existing.id, recordPayload);
    } else {
      await addBreeding(recordPayload);
    }

    // Automatically update doe flushing record to Complete so she is unmarked from active flushing
    setDoeRecords(prev =>
      prev.map(r =>
        r.doe_tag.trim().toUpperCase() === cleanDoe
          ? { ...r, status: 'Complete' as const }
          : r
      )
    );

    // If buck was conditioning, mark readiness as Ready
    setBuckRecords(prev =>
      prev.map(r =>
        r.buck_tag.trim().toUpperCase() === cleanSire && r.breeding_readiness !== 'Ready'
          ? { ...r, breeding_readiness: 'Ready' as const }
          : r
      )
    );

    setSaveSuccessMsg(`Doe ${cleanDoe} added to Mating Roster (Autocalculated kidding: ${formattedKiddingDate}).`);

    if (calculationMode === 'health_record') {
      await addHealth({
        goat_id: selectedDoeTag,
        condition: `Pregnancy Confirmed (${fetalAgeDays}d fetal age)`,
        treatment: `Gestation tracked (${gestationDays}d total). Expected kidding: ${formattedKiddingDate}`,
        checkup_date: checkupDate,
        checkup_type: 'Pregnancy Check',
        is_pregnant: true,
        fetal_age_days: fetalAgeDays,
        custom_gestation_days: gestationDays,
        vet_name: 'Breeding Management',
      });
    }

    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  // 1-Click Confirm Pregnancy from Mating & Breeding table
  const handleConfirmPregnancy = async (recordId: string, doeTag: string) => {
    const todayStr = new Date().toISOString().split('T')[0];
    await updateBreeding(recordId, {
      conception_status: 'Confirmed',
      confirmation_date: todayStr,
      status: 'Active',
    });
    setSaveSuccessMsg(`Pregnancy confirmed for Doe ${doeTag}! Moved to Pregnancy & Kidding countdown.`);
    setTimeout(() => setSaveSuccessMsg(null), 4000);
  };

  // Change conception status
  const handleUpdateConceptionStatus = async (recordId: string, newStatus: ConceptionStatus, doeTag: string) => {
    const todayStr = new Date().toISOString().split('T')[0];
    await updateBreeding(recordId, {
      conception_status: newStatus,
      confirmation_date: newStatus === 'Confirmed' ? todayStr : undefined,
    });
    if (newStatus === 'Confirmed') {
      setSaveSuccessMsg(`Pregnancy confirmed for Doe ${doeTag}! Moved to Pregnancy & Kidding.`);
    } else {
      setSaveSuccessMsg(`Conception status updated to "${newStatus}" for Doe ${doeTag}.`);
    }
    setTimeout(() => setSaveSuccessMsg(null), 4000);
  };

  // Delete mating record
  const handleDeleteMatingRecord = async (recordId: string, doeTag: string) => {
    await deleteBreeding(recordId);
    setSaveSuccessMsg(`Mating record for Doe ${doeTag} removed.`);
    setTimeout(() => setSaveSuccessMsg(null), 4000);
  };

  // Tab 3: Confirmed pregnancies only
  // "Only animals whose pregnancy has been confirmed move here."
  const confirmedPregnancies = useMemo(() => {
    return breeding.filter(
      b => b.conception_status === 'Confirmed' || b.status === 'Delivered'
    );
  }, [breeding]);

  const activeConfirmedDoes = useMemo(() => {
    const list = [...confirmedPregnancies.filter(b => b.status === 'Active' || !b.status)];
    const existingTags = new Set(list.map(b => (b.female_id || '').trim().toUpperCase()));

    // Ensure all pregnant does in the herd appear on this Pregnancy & Kidding watchlist
    goats.forEach(g => {
      if (g.status === 'Pregnant' && g.gender?.toLowerCase().startsWith('f')) {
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
  }, [confirmedPregnancies, goats]);

  const deliveredConfirmedRecords = useMemo(() => {
    return confirmedPregnancies.filter(b => b.status === 'Delivered');
  }, [confirmedPregnancies]);

  // Tab 2 Mated records partition
  // "A mated doe should stay here until pregnancy/conception is confirmed."
  const pendingAndSuspectedMated = useMemo(() => {
    return breeding.filter(
      b => b.status !== 'Delivered' && (b.conception_status === 'Pending' || b.conception_status === 'Suspected' || !b.conception_status)
    );
  }, [breeding]);

  const confirmedMated = useMemo(() => {
    return breeding.filter(
      b => b.conception_status === 'Confirmed' || b.status === 'Delivered'
    );
  }, [breeding]);

  const failedMated = useMemo(() => {
    return breeding.filter(b => b.conception_status === 'Failed' || b.status === 'Failed');
  }, [breeding]);

  const displayedMatedRecords = useMemo(() => {
    if (matingTableFilter === 'awaiting') return pendingAndSuspectedMated;
    if (matingTableFilter === 'confirmed') return confirmedMated;
    if (matingTableFilter === 'failed') return failedMated;
    return breeding;
  }, [matingTableFilter, pendingAndSuspectedMated, confirmedMated, failedMated, breeding]);

  // Due notification banner (only confirmed pregnant does)
  const dueDoes = useMemo(() => {
    const todayMidnight = new Date();
    todayMidnight.setHours(0, 0, 0, 0);

    return activeConfirmedDoes
      .filter(b => {
        if (!b.expected_birth) return false;
        const target = new Date(b.expected_birth);
        target.setHours(0, 0, 0, 0);
        const days = Math.ceil((target.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
        return days === 0 || days === 1;
      })
      .map(b => {
        const target = new Date(b.expected_birth);
        target.setHours(0, 0, 0, 0);
        const daysLeft = Math.ceil((target.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
        return {
          ...b,
          daysLeft,
        };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [activeConfirmedDoes]);

  // Scheduled matings today
  const todayMatingRecords = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    return breeding.filter(b => b.status === 'Active' && b.mating_date === todayStr);
  }, [breeding]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl sm:text-3xl font-medium text-stone-900 dark:text-white tracking-tight">
          {pageDetails.title}
        </h2>
        <p className="text-stone-500 text-sm max-w-2xl mt-1.5">
          {pageDetails.description}
        </p>
      </div>

      {/* In-Page Sub-Tab Switcher with Notification Indicator Badges */}
      <div className="flex items-center gap-2 border-b border-stone-200 dark:border-stone-800 pb-3 overflow-x-auto scrollbar-none">
        <button
          type="button"
          id="btn-subtab-pre-breeding"
          onClick={() => setActiveBreedingTab('pre_breeding')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
            activeBreedingTab === 'pre_breeding'
              ? 'bg-[#0F6E56] text-white shadow-xs'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750'
          }`}
        >
          <span>Pre-Breeding Preparation</span>
        </button>

        <button
          type="button"
          id="btn-subtab-mating-breeding"
          onClick={() => setActiveBreedingTab('mating_breeding')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
            activeBreedingTab === 'mating_breeding'
              ? 'bg-[#0F6E56] text-white shadow-xs'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750'
          }`}
        >
          <span>Mating & Breeding</span>
          {todayMatingRecords.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white shadow-xs">
              {todayMatingRecords.length} Today
            </span>
          )}
        </button>

        <button
          type="button"
          id="btn-subtab-pregnancy-kidding"
          onClick={() => setActiveBreedingTab('pregnancy_kidding')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
            activeBreedingTab === 'pregnancy_kidding'
              ? 'bg-[#0F6E56] text-white shadow-xs'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750'
          }`}
        >
          <span>Pregnancy & Kidding</span>
          {dueDoes.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white shadow-xs animate-pulse">
              {dueDoes.length} Due
            </span>
          )}
        </button>
      </div>

      {/* Exact Page Notification Alert: Kidding Deliveries Due */}
      {dueDoes.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-300 dark:border-rose-700 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-bold text-rose-950 dark:text-rose-200">
                  {dueDoes.length} Pregnant Doe{dueDoes.length > 1 ? 's' : ''} Due for Delivery (Kidding Alert)
                </h4>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-200 text-rose-900 dark:bg-rose-900 dark:text-rose-100">
                  Immediate Attention
                </span>
              </div>
              <p className="text-xs text-rose-800 dark:text-rose-300 mt-1">
                {dueDoes.map(d => `${d.female_id} (${d.daysLeft === 0 ? 'Due Today 0d' : 'Due Tomorrow 1d'})`).join(', ')}. Monitor for labor contractions, pelvic ligament softening, and prepare clean bedding.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveBreedingTab('pregnancy_kidding')}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <span>View Kidding Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Exact Page Notification Alert: Scheduled Mating Today */}
      {todayMatingRecords.length > 0 && activeBreedingTab !== 'mating_breeding' && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-700 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                  {todayMatingRecords.length} Breeding Event{todayMatingRecords.length > 1 ? 's' : ''} Scheduled Today
                </h4>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100">
                  Today
                </span>
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-1">
                Mating scheduled today for doe(s): {todayMatingRecords.map(m => m.female_id).join(', ')}.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveBreedingTab('mating_breeding')}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <span>View Mating Roster</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {saveSuccessMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm font-semibold flex items-center gap-2 shadow-xs animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: PRE-BREEDING PREPARATION                                          */}
      {/* ========================================================================= */}
      {activeBreedingTab === 'pre_breeding' && (
        <DoeFlushingBuckConditioning
          goats={goats}
          onCountsChange={setPreBreedingCounts}
          doeRecords={doeRecords}
          setDoeRecords={setDoeRecords}
          buckRecords={buckRecords}
          setBuckRecords={setBuckRecords}
          matedDoeTags={matedDoeTags}
          matedBuckTags={matedBuckTags}
        />
      )}

      {/* ========================================================================= */}
      {/* TAB 2: MATING & BREEDING (TRACK ACTUAL MATING & PENDING CONCEPTION)       */}
      {/* ========================================================================= */}
      {activeBreedingTab === 'mating_breeding' && (
        <div className="space-y-6">
          {/* Simple, Responsive Log Mating Form */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <Heart className="w-5 h-5 text-emerald-600" />
                  <span>Log Mating Event</span>
                </h3>
                <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
                  Record mating for prepared does. The system automatically calculates potential kidding dates and manages the roster.
                </p>
              </div>

              {availableFlushingDoes.length > 0 && (
                <span className="text-sm text-stone-600 dark:text-stone-300 font-medium">
                  <strong className="text-stone-900 dark:text-white font-mono">{availableFlushingDoes.length}</strong> doe{availableFlushingDoes.length === 1 ? '' : 's'} available to mate
                </span>
              )}
            </div>

            {availableFlushingDoes.length === 0 ? (
              <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
                <div className="text-stone-700 dark:text-stone-200">
                  <span className="font-semibold text-stone-900 dark:text-white">All prepared does have been moved to the Mating Roster below.</span>
                  <p className="text-stone-500 text-xs sm:text-sm mt-0.5">To mate additional does, add and prepare them in Pre-Breeding Preparation first.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveBreedingTab('pre_breeding')}
                  className="px-4 py-2 rounded-xl bg-[#0F6E56] hover:bg-[#0c5945] text-white text-sm font-semibold shrink-0 cursor-pointer"
                >
                  Pre-Breeding Preparation →
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); handleSaveToBreeding(); }} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* 1. Doe Selection - strictly available flushing does not yet on the mating roster */}
                  <div>
                    <label className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5">
                      Doe (Dam) * <span className="text-xs font-normal text-stone-500">({availableFlushingDoes.length} available)</span>
                    </label>
                    <select
                      id="select-doe-tag"
                      value={selectedDoeTag}
                      onChange={e => handleDoeSelect(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 border border-stone-300 dark:border-stone-700 rounded-xl text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {availableFlushingDoes.map(d => (
                        <option key={d.id} value={d.tag_number}>
                          {d.tag_number} — {d.breed} {d.name ? `(${d.name})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 2. Sire Selection - Conditioning Bucks */}
                  <div>
                    <label className="block text-sm font-semibold text-stone-800 dark:text-stone-200 mb-1.5">
                      Sire (Buck) * <span className="text-xs font-normal text-stone-500">({conditioningBucks.length} conditioned)</span>
                    </label>
                    <select
                      id="select-sire-tag"
                      value={selectedSireTag}
                      onChange={e => setSelectedSireTag(e.target.value)}
                      required
                      disabled={conditioningBucks.length === 0}
                      className="w-full px-3.5 py-2.5 border border-stone-300 dark:border-stone-700 rounded-xl text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:bg-stone-100 disabled:text-stone-400"
                    >
                      {conditioningBucks.length === 0 ? (
                        <option value="">-- No conditioning bucks available --</option>
                      ) : (
                        conditioningBucks.map(b => (
                          <option key={b.id} value={b.tag_number}>
                            {b.tag_number} — {b.breed} {b.name ? `(${b.name})` : ''}
                          </option>
                        ))
                      )}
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
                      <option value="Natural">Natural</option>
                      <option value="Hand-mated">Hand-mated</option>
                      <option value="Pasture-mated">Pasture-mated</option>
                      <option value="Artificial Insemination">Artificial Insemination</option>
                    </select>
                  </div>
                </div>

                {/* Autocalculated Info + Action Button */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-stone-100 dark:border-stone-800 text-sm">
                  <div className="text-stone-600 dark:text-stone-300">
                    <span>
                      Gestation: <strong className="text-stone-900 dark:text-white font-bold">{gestationDays}d</strong> ({selectedBreedPreset.split(' ')[0]}) · Autocalculated Kidding: <strong className="text-emerald-700 dark:text-emerald-400 font-mono font-bold">{kiddingTargetDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</strong> (±3d window)
                    </span>
                  </div>

                  <button
                    id="btn-save-breeding-record"
                    type="submit"
                    disabled={!selectedDoeTag || !selectedSireTag || availableFlushingDoes.length === 0}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#0F6E56] hover:bg-[#0c5945] text-white text-sm font-semibold rounded-xl transition-colors shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Heart className="w-4.5 h-4.5" />
                    <span>Log Mating &amp; Move to Roster</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Section 2: Table of Mated Animals */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <Heart className="w-5 h-5 text-emerald-600" />
                  <span>Mated Animals Roster</span>
                </h3>
                <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
                  Animals that have actually been mated. A mated doe remains here until pregnancy is confirmed.
                </p>
              </div>

              {/* Filter controls */}
              <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-stone-800 p-1.5 rounded-xl text-xs sm:text-sm font-semibold">
                <button
                  type="button"
                  onClick={() => setMatingTableFilter('awaiting')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    matingTableFilter === 'awaiting'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                >
                  Awaiting Confirmation ({pendingAndSuspectedMated.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMatingTableFilter('all')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    matingTableFilter === 'all'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                >
                  All Mated ({breeding.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMatingTableFilter('confirmed')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    matingTableFilter === 'confirmed'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                >
                  Confirmed ({confirmedMated.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMatingTableFilter('failed')}
                  className={`px-3 py-1.5 rounded-lg transition-all ${
                    matingTableFilter === 'failed'
                      ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                  }`}
                >
                  Failed ({failedMated.length})
                </button>
              </div>
            </div>

            {/* Mated Table */}
            <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-stone-50 dark:bg-stone-850 text-stone-700 dark:text-stone-300 font-semibold text-xs sm:text-sm border-b border-stone-200 dark:border-stone-700">
                  <tr>
                    <th className="py-3 px-3.5">Doe Tag</th>
                    <th className="py-3 px-3.5">Sire/Buck Tag</th>
                    <th className="py-3 px-3.5">Mating Date</th>
                    <th className="py-3 px-3.5">Breed</th>
                    <th className="py-3 px-3.5">Mating Method</th>
                    <th className="py-3 px-3.5">Days Since Mating</th>
                    <th className="py-3 px-3.5">Conception Status</th>
                    <th className="py-3 px-3.5">Potential Kidding</th>
                    <th className="py-3 px-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-sm">
                  {displayedMatedRecords.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-sm text-stone-400">
                        No mated animals found in this view. Use the form above to log a mating event.
                      </td>
                    </tr>
                  ) : (
                    displayedMatedRecords.map(rec => {
                      const mDate = new Date(rec.mating_date);
                      const tDate = new Date();
                      tDate.setHours(0, 0, 0, 0);
                      const mMidnight = new Date(mDate);
                      mMidnight.setHours(0, 0, 0, 0);
                      const daysAgo = Math.max(0, Math.floor((tDate.getTime() - mMidnight.getTime()) / (1000 * 60 * 60 * 24)));
                      const isConfirmed = rec.conception_status === 'Confirmed' || rec.status === 'Delivered';

                      return (
                        <tr key={rec.id} className="hover:bg-stone-50/60 dark:hover:bg-stone-850/60 transition-colors">
                          <td className="py-3 px-3.5 font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 whitespace-nowrap">
                            {rec.female_id}
                          </td>
                          <td className="py-3 px-3.5 font-mono text-sm text-stone-700 dark:text-stone-300 whitespace-nowrap">
                            {rec.male_id}
                          </td>
                          <td className="py-3 px-3.5 font-mono text-sm text-stone-700 dark:text-stone-300 whitespace-nowrap">
                            {rec.mating_date}
                          </td>
                          <td className="py-3 px-3.5 text-sm text-stone-700 dark:text-stone-300 whitespace-nowrap">
                            {rec.breed || 'Standard Caprine'}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                              {rec.mating_method || 'Natural'}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 font-mono text-sm text-stone-700 dark:text-stone-300 whitespace-nowrap">
                            {daysAgo} days ago
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span
                              className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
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
                          </td>
                          <td className="py-3 px-3.5 font-mono font-semibold text-sm text-stone-900 dark:text-stone-100 whitespace-nowrap">
                            {rec.expected_birth}
                          </td>
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              {!isConfirmed && (
                                <button
                                  type="button"
                                  onClick={() => handleConfirmPregnancy(rec.id, rec.female_id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold shadow-2xs transition-colors cursor-pointer"
                                  title="Confirm pregnancy: moves doe to Pregnancy & Kidding countdown roster"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Confirm Pregnancy</span>
                                </button>
                              )}

                              {isConfirmed && (
                                <button
                                  type="button"
                                  onClick={() => setActiveBreedingTab('pregnancy_kidding')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold border border-emerald-200 transition-colors cursor-pointer"
                                  title="View in Pregnancy & Kidding"
                                >
                                  <span>In Tab 3 →</span>
                                </button>
                              )}

                              {/* Status Select dropdown */}
                              <select
                                value={rec.conception_status || 'Pending'}
                                onChange={e => handleUpdateConceptionStatus(rec.id, e.target.value as ConceptionStatus, rec.female_id)}
                                className="px-2 py-1 border border-stone-200 dark:border-stone-700 rounded-lg text-xs bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium"
                              >
                                <option value="Pending">Pending</option>
                                <option value="Suspected">Suspected</option>
                                <option value="Confirmed">Confirmed</option>
                                <option value="Failed">Failed</option>
                              </select>

                              {/* Delete */}
                              <button
                                type="button"
                                onClick={() => handleDeleteMatingRecord(rec.id, rec.female_id)}
                                className="p-1.5 rounded text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                title="Delete Mating Record"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: PREGNANCY & KIDDING (CONFIRMED PREGNANCIES THROUGH DELIVERY)       */}
      {/* ========================================================================= */}
      {activeBreedingTab === 'pregnancy_kidding' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-stone-100 dark:border-stone-800">
              <div>
                <h3 className="text-lg font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <Baby className="w-5 h-5 text-rose-500" />
                  <span>Confirmed Pregnancy &amp; Kidding Watchlist</span>
                </h3>
                <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
                  Only animals with confirmed pregnancy appear here. Track countdowns, clinical milestones, and kidding outcomes.
                </p>
              </div>

              {/* Status and Kid Count Badges */}
              <div className="flex items-center flex-wrap gap-2">
                <span
                  id="badge-active-gestations"
                  className="text-xs sm:text-sm font-semibold px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5"
                >
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span>{activeConfirmedDoes.length} Confirmed Expectant Does</span>
                </span>
                <span
                  id="badge-kids-recorded"
                  className="text-xs sm:text-sm font-bold px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/70 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 flex items-center gap-1.5 shadow-2xs"
                >
                  <GoatKidIcon className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                  <span>{kidGrowthRecords.length} Recorded Kids</span>
                </span>
              </div>
            </div>

            {/* Filter Toggle Controls: Active Countdown vs Delivered */}
            <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-stone-800 p-1.5 rounded-xl w-fit text-xs sm:text-sm font-semibold">
              <button
                type="button"
                id="filter-watchlist-active"
                onClick={() => setPregnancyTabFilter('active')}
                className={`px-3.5 py-1.5 rounded-lg transition-all ${
                  pregnancyTabFilter === 'active'
                    ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                }`}
              >
                Active Gestation Countdown ({activeConfirmedDoes.length})
              </button>
              <button
                type="button"
                id="filter-watchlist-delivered"
                onClick={() => setPregnancyTabFilter('delivered')}
                className={`px-3.5 py-1.5 rounded-lg transition-all ${
                  pregnancyTabFilter === 'delivered'
                    ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs font-bold'
                    : 'text-stone-600 dark:text-stone-400 hover:text-stone-900'
                }`}
              >
                Delivered History ({deliveredConfirmedRecords.length})
              </button>
            </div>

            {/* Confirmed Pregnancies Table */}
            <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
              <table className="w-full text-left text-sm border-collapse">
                <thead className="bg-stone-50 dark:bg-stone-850 text-stone-700 dark:text-stone-300 font-semibold text-xs sm:text-sm border-b border-stone-200 dark:border-stone-700">
                  <tr>
                    <th className="py-3 px-3.5">Doe Tag</th>
                    <th className="py-3 px-3.5">Sire</th>
                    <th className="py-3 px-3.5">Mating Date</th>
                    <th className="py-3 px-3.5">Confirmation Date</th>
                    <th className="py-3 px-3.5">Gestation</th>
                    <th className="py-3 px-3.5">Current Day</th>
                    <th className="py-3 px-3.5">Expected Kidding</th>
                    <th className="py-3 px-3.5">Delivery Window</th>
                    <th className="py-3 px-3.5">Days Remaining</th>
                    <th className="py-3 px-3.5 text-right">Pregnancy Milestones &amp; Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800 text-sm">
                  {(pregnancyTabFilter === 'active' ? activeConfirmedDoes : deliveredConfirmedRecords).length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center">
                        <div className="max-w-sm mx-auto space-y-2">
                          <Baby className="w-8 h-8 text-stone-300 mx-auto" />
                          <p className="text-base font-semibold text-stone-800 dark:text-stone-200">
                            {pregnancyTabFilter === 'delivered'
                              ? 'No delivered kidding records yet'
                              : 'No confirmed pregnancies in countdown'}
                          </p>
                          <p className="text-sm text-stone-500">
                            {pregnancyTabFilter === 'delivered'
                              ? 'When expectant does reach their due date, use "Goat Gave Birth" to record deliveries and register kids.'
                              : 'To add does here, log a mating event in Tab 2 (Mating & Breeding) and click "Confirm Pregnancy".'}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    (pregnancyTabFilter === 'active' ? activeConfirmedDoes : deliveredConfirmedRecords).map(b => {
                      const isDelivered = b.status === 'Delivered';
                      const targetDate = new Date(b.expected_birth);
                      const todayMidnight = new Date();
                      todayMidnight.setHours(0, 0, 0, 0);
                      const targetMidnight = new Date(targetDate);
                      targetMidnight.setHours(0, 0, 0, 0);
                      const daysLeft = Math.ceil((targetMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
                      const isDue = daysLeft <= 0;
                      const isDueSoon = daysLeft <= 7 && daysLeft > 0;
                      const isOverdue = daysLeft < 0;

                      const mDate = new Date(b.mating_date);
                      mDate.setHours(0, 0, 0, 0);
                      const currDay = Math.max(0, Math.floor((todayMidnight.getTime() - mDate.getTime()) / (1000 * 60 * 60 * 24)));
                      const gDays = b.gestation_days || 150;
                      const pct = Math.min(100, Math.round((currDay / gDays) * 100));

                      const winStart = new Date(targetMidnight.getTime() - 3 * 24 * 60 * 60 * 1000);
                      const winEnd = new Date(targetMidnight.getTime() + 3 * 24 * 60 * 60 * 1000);

                      return (
                        <tr
                          key={b.id}
                          className={`transition-colors ${
                            isDelivered
                              ? 'bg-emerald-50/20 dark:bg-emerald-950/10 hover:bg-emerald-50/40'
                              : 'hover:bg-stone-50/50 dark:hover:bg-stone-800/40'
                          }`}
                        >
                          <td className="py-3 px-3.5 font-mono font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100 whitespace-nowrap">
                            {b.female_id}
                          </td>
                          <td className="py-3 px-3.5 font-mono text-sm text-stone-700 dark:text-stone-300 whitespace-nowrap">
                            {b.male_id}
                          </td>
                          <td className="py-3 px-3.5 font-mono text-sm text-stone-700 dark:text-stone-300 whitespace-nowrap">
                            {b.mating_date}
                          </td>
                          <td className="py-3 px-3.5 font-mono text-sm text-stone-700 dark:text-stone-300 whitespace-nowrap">
                            {b.confirmation_date || b.mating_date}
                          </td>
                          <td className="py-3 px-3.5 font-mono text-sm text-stone-700 dark:text-stone-300 whitespace-nowrap">
                            {gDays}d
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap min-w-[120px]">
                            <div className="space-y-1">
                              <span className="font-mono font-bold text-xs sm:text-sm text-stone-800 dark:text-stone-200">
                                Day {currDay} of {gDays}d
                              </span>
                              <div className="w-full bg-stone-200 dark:bg-stone-700 rounded-full h-2 overflow-hidden">
                                <div
                                  className="bg-emerald-500 h-full rounded-full transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3.5 font-mono font-bold text-sm text-stone-900 dark:text-stone-100 whitespace-nowrap">
                            {targetDate.toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </td>
                          <td className="py-3 px-3.5 font-mono text-xs sm:text-sm text-stone-600 dark:text-stone-400 whitespace-nowrap">
                            {winStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} –{' '}
                            {winEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            {isDelivered ? (
                              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 flex items-center gap-1 w-fit">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Delivered</span>
                              </span>
                            ) : (
                              <span
                                className={`px-2.5 py-1 rounded-full text-xs font-bold font-mono ${
                                  isOverdue
                                    ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                    : isDueSoon
                                    ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                }`}
                              >
                                {isOverdue
                                  ? `Overdue (${Math.abs(daysLeft)}d)`
                                  : daysLeft === 0
                                  ? 'Due Today!'
                                  : `${daysLeft}d left`}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              {/* View Milestones Button */}
                              <button
                                type="button"
                                onClick={() => setSelectedMilestoneRecord(b)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                                title="View clinical pregnancy milestones roadmap"
                              >
                                <Activity className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Milestones</span>
                              </button>

                              {/* Kidding Actions */}
                              {isDelivered ? (
                                <button
                                  type="button"
                                  onClick={() => setSelectedBreedingForDelivery(b)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs sm:text-sm font-semibold border border-emerald-200 transition-colors cursor-pointer"
                                  title="Manage registered kids"
                                >
                                  <GoatKidIcon className="w-4 h-4" />
                                  <span>Manage Kids ({b.kids_born || b.registered_kids?.length || (b.kid_tags ? b.kid_tags.length : 1)})</span>
                                </button>
                              ) : isDue ? (
                                <button
                                  type="button"
                                  id={`btn-birth-${b.id}`}
                                  onClick={() => setSelectedBreedingForDelivery(b)}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer ring-2 ring-emerald-500/20"
                                  title={`Doe ${b.female_id} reached expected due date! Click to record delivery`}
                                >
                                  <GoatKidIcon className="w-4 h-4" />
                                  <span>Goat Gave Birth</span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-400 border border-stone-200 dark:border-stone-700 cursor-not-allowed opacity-80"
                                  >
                                    <Lock className="w-3.5 h-3.5 text-stone-400" />
                                    <span>Active ({daysLeft}d)</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedBreedingForDelivery(b)}
                                    className="text-xs font-semibold text-emerald-600 underline hover:text-emerald-700 cursor-pointer"
                                    title="Record delivery if goat gave birth early"
                                  >
                                    Early?
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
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
            desc: 'Real-time B-mode ultrasound scan to detect viable fetal heartbeats and count multiples.',
          },
          {
            day: 100,
            title: 'Nutritional Energy Ramp-Up',
            date: new Date(cDate.getTime() + 100 * 86400000),
            desc: 'Introduce high-energy grain concentrate (0.5 kg/day) to prevent pregnancy toxemia/ketosis.',
          },
          {
            day: 120,
            title: 'CD/T Vaccine Booster (Essential)',
            date: new Date(cDate.getTime() + 120 * 86400000),
            desc: 'Administer Clostridium Types C & D and Tetanus toxoid booster to enrich maternal colostrum.',
          },
          {
            day: 135,
            title: 'Maternity Pen Setup & Udder Inspection',
            date: new Date(cDate.getTime() + 135 * 86400000),
            desc: 'Clean and bed individual kidding stall with dry straw. Observe "bagging up" of udder.',
          },
          {
            day: 145,
            title: 'Active Kidding Delivery Watch (Day 145–150)',
            date: new Date(cDate.getTime() + 145 * 86400000),
            desc: 'Check pelvic ligament relaxation, cervical discharge, nesting behavior, and slight body temp drop.',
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
                  className="p-1 rounded-lg text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Progress Summary */}
              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/80 border border-stone-200 dark:border-stone-700/80 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-stone-700 dark:text-stone-300">
                    Gestation Progress: <strong className="text-emerald-700 dark:text-emerald-400">Day {elapsed} of {gDays}d</strong>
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
                  className="px-4 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Kidding & Newborn Kid Registration Modal */}
      <RecordKiddingModal
        isOpen={!!selectedBreedingForDelivery}
        onClose={() => setSelectedBreedingForDelivery(null)}
        breedingRecord={selectedBreedingForDelivery}
        onSuccess={({ damTag, kidsCount }) => {
          setSelectedBreedingForDelivery(null);
          setSaveSuccessMsg(
            `Birth confirmed for ${damTag} (${kidsCount} kid${kidsCount > 1 ? 's' : ''}). Dam is now Active.`
          );
          setTimeout(() => setSaveSuccessMsg(null), 5000);
        }}
      />
    </div>
  );
};
