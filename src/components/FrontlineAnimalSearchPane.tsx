import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { GoatRecord, KidGrowthRecord, BreedingRecord } from '../types';
import {
  Home,
  Search,
  X,
  Bell,
  Scale,
  Stethoscope,
  Skull,
  Sparkles,
  Shield,
  Check,
  ChevronRight,
  ChevronDown,
  Baby,
  LogOut,
  UserCheck,
  Syringe,
  GitMerge,
  ScanLine,
} from 'lucide-react';
import { formatGoatAge, getGoatAgeInMonths } from '../utils/dateHelper';
import { isBreedingEligible } from '../utils/breedingHelper';
import { normalizeAnimalKey } from '../utils/healthMetricsHelper';

export interface UnifiedAnimal {
  id: string;
  isKid: boolean;
  tag: string;
  tag_number: string;
  name?: string;
  breed: string;
  gender: 'Female' | 'Male' | string;
  dob?: string;
  weight_kg?: number;
  status: string;
  group?: string;
  dam_tag?: string;
  sire_tag?: string;
  notes?: string;
  rawGoat?: GoatRecord;
  rawKid?: KidGrowthRecord;
}

export interface FrontlineAnimalSearchPaneProps {
  role: 'Staff' | 'Vet';
  title?: string;
  notificationCount?: number;
  onNotificationClick?: () => void;
  onHomeClick?: () => void;
  onMenuClick?: () => void;
  onNavigateToHealth: (animalTag: string, animal: UnifiedAnimal) => void;
  onNavigateToMortality: (animalTag: string, animal: UnifiedAnimal) => void;
  onNavigateToFlushing?: (doeTag: string) => void;
  onNavigateToBuckPrep?: (buckTag: string) => void;
  onNavigateToMating?: (animalTag: string, animal: UnifiedAnimal) => void;
  onNavigateToQuarantine?: (animalTag: string, animal: UnifiedAnimal) => void;
  onNavigateToVaccinate?: (animalTag: string, animal: UnifiedAnimal) => void;
  onNavigateToUltrasound?: (animalTag: string, animal: UnifiedAnimal) => void;
  onRecordBirth?: (doeTag: string, breedingRecord?: BreedingRecord | null) => void;
  onSelectGoatRecord?: (goat: GoatRecord) => void;
  selectedAnimalOverride?: UnifiedAnimal | null;
  onClearSelectedAnimalOverride?: () => void;
}

export const FrontlineAnimalSearchPane: React.FC<FrontlineAnimalSearchPaneProps> = ({
  role,
  title,
  notificationCount = 0,
  onNotificationClick,
  onHomeClick,
  onMenuClick,
  onNavigateToHealth,
  onNavigateToMortality,
  onNavigateToMating,
  onNavigateToQuarantine,
  onNavigateToVaccinate,
  onNavigateToUltrasound,
  onNavigateToBuckPrep,
  onRecordBirth,
  selectedAnimalOverride,
  onClearSelectedAnimalOverride,
}) => {
  const {
    farmName,
    user,
    activeStaffUser,
    activeRole,
    setActiveRole,
    logout,
    goats,
    sales,
    mortalities,
    kidGrowthRecords,
    breeding,
    doeFlushingRecords,
    buckConditioningRecords,
    addGoatWeightRecord,
    addDoeFlushingRecord,
    addBuckConditioningRecord,
    logActivity,
  } = useFarm();
  const { showToast } = useToast();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedAnimal, setSelectedAnimal] = useState<UnifiedAnimal | null>(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Inline action states inside the modal (no prepopulation on weigh-in)
  const [isEditingWeight, setIsEditingWeight] = useState(false);
  const [weightDateVal, setWeightDateVal] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [weightInputStr, setWeightInputStr] = useState<string>('');
  const [isSavingWeight, setIsSavingWeight] = useState(false);

  const [showFlushingForm, setShowFlushingForm] = useState(false);
  const [flushDiet, setFlushDiet] = useState('High-protein alfalfa + 300g concentrate/day');
  const [flushTargetBCS] = useState(3.5);

  const [showBuckPrepForm, setShowBuckPrepForm] = useState(false);
  const [buckSoundness, setBuckSoundness] = useState('Conditioning');
  const [buckFeeding] = useState('High-protein ration');

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const actorName = activeStaffUser?.full_name || (role === 'Vet' ? 'Veterinary Officer' : 'Farm Staff');
  const displayUserName = activeStaffUser?.full_name || farmName || 'Lula';

  // Sync external selection override
  useEffect(() => {
    if (selectedAnimalOverride) {
      handleSelectAnimal(selectedAnimalOverride);
    }
  }, [selectedAnimalOverride]);

  const saleKeys = useMemo(() => {
    const set = new Set<string>();
    (sales || []).forEach(s => {
      const k = normalizeAnimalKey(s.goat_id);
      if (k) set.add(k);
    });
    return set;
  }, [sales]);

  const mortalityKeys = useMemo(() => {
    const set = new Set<string>();
    (mortalities || []).forEach(m => {
      const k = normalizeAnimalKey(m.goat_id);
      if (k) set.add(k);
    });
    return set;
  }, [mortalities]);

  // Build unified registry of all animals (adults + kids)
  const allUnifiedAnimals = useMemo<UnifiedAnimal[]>(() => {
    const list: UnifiedAnimal[] = [];
    const seenTags = new Set<string>();

    (goats || []).forEach(g => {
      const cleanTag = (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase();
      if (cleanTag) seenTags.add(cleanTag);
      const stLower = (g.status || 'Active').trim().toLowerCase();
      const resolvedStatus =
        stLower === 'dead' || stLower === 'deceased' || Boolean(g.death_date) || (cleanTag && mortalityKeys.has(cleanTag)) || mortalityKeys.has(normalizeAnimalKey(g.id))
          ? 'Dead'
          : stLower === 'sold' || (cleanTag && saleKeys.has(cleanTag)) || saleKeys.has(normalizeAnimalKey(g.id))
          ? 'Sold'
          : (g.status || 'Active');
      list.push({
        id: g.id,
        isKid: false,
        tag: (g.tag_number || '').replace(/^#+/, '').trim(),
        tag_number: g.tag_number || '',
        name: g.name,
        breed: g.breed || 'Goat',
        gender: g.gender || 'Female',
        dob: g.dob,
        weight_kg: g.weight_kg,
        status: resolvedStatus,
        group: g.group ? `Group ${g.group}` : 'Herd',
        dam_tag: g.dam_tag,
        sire_tag: g.sire_tag,
        notes: g.notes,
        rawGoat: g,
      });
    });

    (kidGrowthRecords || []).forEach(k => {
      const cleanTag = (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase();
      if (cleanTag && seenTags.has(cleanTag)) return;
      if (cleanTag) seenTags.add(cleanTag);

      const stLower = (k.status || 'Nursing').trim().toLowerCase();
      const resolvedStatus =
        stLower === 'dead' || stLower === 'deceased' || (cleanTag && mortalityKeys.has(cleanTag)) || mortalityKeys.has(normalizeAnimalKey(k.id))
          ? 'Dead'
          : stLower === 'sold' || (cleanTag && saleKeys.has(cleanTag)) || saleKeys.has(normalizeAnimalKey(k.id))
          ? 'Sold'
          : (k.status || 'Nursing');

      const currentWeight = k.thirty_day_weight_kg || k.weaning_weight_kg || k.birth_weight_kg;
      list.push({
        id: k.id,
        isKid: true,
        tag: (k.kid_tag || '').replace(/^#+/, '').trim(),
        tag_number: k.kid_tag || '',
        name: k.kid_name,
        breed: k.breed || 'Kid',
        gender: k.gender || 'Female',
        dob: k.dob,
        weight_kg: currentWeight,
        status: resolvedStatus,
        group: 'Nursery',
        dam_tag: k.dam_tag,
        sire_tag: k.sire_tag,
        notes: k.notes,
        rawKid: k,
      });
    });

    return list;
  }, [goats, kidGrowthRecords, saleKeys, mortalityKeys]);

  // Keep selectedAnimal fresh when goats or kidGrowthRecords update (e.g., after weigh-in or flushing)
  const currentSelectedAnimal = useMemo<UnifiedAnimal | null>(() => {
    if (!selectedAnimal) return null;
    const found = allUnifiedAnimals.find(
      a => a.id === selectedAnimal.id || a.tag.toUpperCase() === selectedAnimal.tag.toUpperCase()
    );
    return found || selectedAnimal;
  }, [selectedAnimal, allUnifiedAnimals]);

  // Live filter based on query
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allUnifiedAnimals
      .filter(a => {
        const tagMatch = (a.tag || '').toLowerCase().includes(q);
        const nameMatch = a.name && a.name.toLowerCase().includes(q);
        const breedMatch = (a.breed || '').toLowerCase().includes(q);
        const groupMatch = a.group && a.group.toLowerCase().includes(q);
        const statusMatch = (a.status || '').toLowerCase().includes(q);
        return tagMatch || nameMatch || breedMatch || groupMatch || statusMatch;
      })
      .slice(0, 15);
  }, [allUnifiedAnimals, searchQuery]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchFocused(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectAnimal = (animal: UnifiedAnimal) => {
    setSelectedAnimal(animal);
    setIsSearchFocused(false);
    setIsSearchOpen(false);
    setSearchQuery('');
    setIsEditingWeight(false);
    setWeightDateVal(todayStr);
    setWeightInputStr('');
    setShowFlushingForm(false);
    setShowBuckPrepForm(false);
  };

  const handleCloseModal = () => {
    setSelectedAnimal(null);
    setIsEditingWeight(false);
    setWeightInputStr('');
    setShowFlushingForm(false);
    setShowBuckPrepForm(false);
    if (onClearSelectedAnimalOverride) {
      onClearSelectedAnimalOverride();
    }
  };

  // Lifecycle & status checks
  const rawStatus = (currentSelectedAnimal?.status || 'Active').trim().toLowerCase();
  const selectedKey = normalizeAnimalKey(currentSelectedAnimal?.tag_number || currentSelectedAnimal?.tag);
  const selectedIdKey = normalizeAnimalKey(currentSelectedAnimal?.id);
  const isDeadOrDeceased = Boolean(
    currentSelectedAnimal &&
      (rawStatus === 'dead' ||
        rawStatus === 'deceased' ||
        Boolean(currentSelectedAnimal.rawGoat?.death_date) ||
        mortalityKeys.has(selectedKey) ||
        mortalityKeys.has(selectedIdKey))
  );
  const isSold = Boolean(
    currentSelectedAnimal &&
      !isDeadOrDeceased &&
      (rawStatus === 'sold' || saleKeys.has(selectedKey) || saleKeys.has(selectedIdKey))
  );
  const isPendingDeathConfirmation = Boolean(
    currentSelectedAnimal &&
      !isDeadOrDeceased &&
      !isSold &&
      (rawStatus === 'awaiting vet' || currentSelectedAnimal.rawGoat?.awaiting_vet_confirmation)
  );
  const isAliveOnFarm = Boolean(
    currentSelectedAnimal && !isDeadOrDeceased && !isSold && !isPendingDeathConfirmation
  );
  const isInQuarantine = !isDeadOrDeceased && !isSold && rawStatus === 'quarantine';

  // Active breeding / pregnancy record for selected doe
  const activePregnancyRecord = useMemo<BreedingRecord | null>(() => {
    if (!currentSelectedAnimal || currentSelectedAnimal.isKid || currentSelectedAnimal.gender !== 'Female') return null;
    const cleanTag = currentSelectedAnimal.tag.toUpperCase();

    const matched = (breeding || []).find(b => {
      const fTag = (b.female_id || '').replace(/^#+/, '').trim().toUpperCase();
      const st = (b.status || '').toLowerCase();
      const cs = (b.conception_status || '').toLowerCase();
      return fTag === cleanTag && st !== 'delivered' && st !== 'failed' && cs !== 'failed';
    });

    return matched || null;
  }, [currentSelectedAnimal, breeding]);

  const isConfirmedPregnantDoe = useMemo<boolean>(() => {
    if (!currentSelectedAnimal || currentSelectedAnimal.isKid || currentSelectedAnimal.gender !== 'Female') return false;
    if (rawStatus === 'pregnant') return true;
    return (
      activePregnancyRecord?.conception_status === 'Confirmed' ||
      (activePregnancyRecord as any)?.pregnancy_status === 'Confirmed'
    );
  }, [currentSelectedAnimal, rawStatus, activePregnancyRecord]);

  const hasPendingUltrasoundRecord = useMemo<boolean>(() => {
    return Boolean(activePregnancyRecord && !isConfirmedPregnantDoe);
  }, [activePregnancyRecord, isConfirmedPregnantDoe]);

  // Pre-breeding enrollment status
  const isAlreadyInFlushing = useMemo(() => {
    if (!currentSelectedAnimal || currentSelectedAnimal.isKid || currentSelectedAnimal.gender !== 'Female') return false;
    const cleanTag = currentSelectedAnimal.tag.toUpperCase();
    return (doeFlushingRecords || []).some(
      r => r.doe_tag.replace(/^#+/, '').trim().toUpperCase() === cleanTag
    );
  }, [currentSelectedAnimal, doeFlushingRecords]);

  const isAlreadyInConditioning = useMemo(() => {
    if (!currentSelectedAnimal || currentSelectedAnimal.isKid || currentSelectedAnimal.gender !== 'Male') return false;
    const cleanTag = currentSelectedAnimal.tag.toUpperCase();
    return (buckConditioningRecords || []).some(
      r =>
        r.buck_tag.replace(/^#+/, '').trim().toUpperCase() === cleanTag &&
        r.health_status !== 'Flagged'
    );
  }, [currentSelectedAnimal, buckConditioningRecords]);

  // 1. Doe Flushing eligibility: Female, Active, not pregnant/mated, Age >= 12 months, Weight >= 25 kg
  const isFlushingEligible = (animal: UnifiedAnimal): boolean => {
    if (animal.isKid) return false;
    const g = animal.rawGoat;
    if (!g) return false;
    const st = (g.status || 'Active').toLowerCase();
    if (st !== 'active') return false;
    if (g.gender !== 'Female') return false;
    if (isConfirmedPregnantDoe || hasPendingUltrasoundRecord) return false;

    if (g.dob) {
      const ageMonths = getGoatAgeInMonths(g.dob);
      if (ageMonths !== null && ageMonths < 12) return false;
    }

    const wt = g.weight_kg;
    if (wt !== undefined && wt !== null && wt > 0 && wt < 25) return false;

    return isBreedingEligible(g, 'Female');
  };

  // 2. Buck Conditioning eligibility: Male, Active, Age >= 12 months, Weight >= 35 kg
  const isBuckConditioningEligible = (animal: UnifiedAnimal): boolean => {
    if (animal.isKid) return false;
    const g = animal.rawGoat;
    if (!g) return false;
    const st = (g.status || 'Active').toLowerCase();
    if (st !== 'active') return false;
    if (g.gender !== 'Male') return false;

    if (g.dob) {
      const ageMonths = getGoatAgeInMonths(g.dob);
      if (ageMonths !== null && ageMonths < 12) return false;
    }

    const wt = g.weight_kg;
    if (wt !== undefined && wt !== null && wt > 0 && wt < 35) return false;

    return isBreedingEligible(g, 'Male');
  };

  // 3. Log Mating eligibility:
  // Strictly females enrolled in flushing (not pregnant/mated/quarantined) OR bucks enrolled in conditioning (not dead/sold/quarantined)
  const isMatingEligible = useMemo(() => {
    if (!currentSelectedAnimal || currentSelectedAnimal.isKid || !isAliveOnFarm || isInQuarantine) return false;
    if (currentSelectedAnimal.gender === 'Female') {
      return isAlreadyInFlushing && !isConfirmedPregnantDoe && !hasPendingUltrasoundRecord;
    }
    if (currentSelectedAnimal.gender === 'Male') {
      return isAlreadyInConditioning;
    }
    return false;
  }, [
    currentSelectedAnimal,
    isAliveOnFarm,
    isInQuarantine,
    isAlreadyInFlushing,
    isConfirmedPregnantDoe,
    hasPendingUltrasoundRecord,
    isAlreadyInConditioning,
  ]);

  // 4. Vet Ultrasound eligibility:
  // Female, alive on farm, not quarantined, and either pending ultrasound confirmation OR breeding-eligible / in flushing (not already confirmed pregnant)
  const isUltrasoundEligible = useMemo(() => {
    if (!currentSelectedAnimal || currentSelectedAnimal.isKid || currentSelectedAnimal.gender !== 'Female') return false;
    if (!isAliveOnFarm || isInQuarantine) return false;
    if (hasPendingUltrasoundRecord) return true;
    if (isConfirmedPregnantDoe) return false;
    return isFlushingEligible(currentSelectedAnimal) || isAlreadyInFlushing;
  }, [
    currentSelectedAnimal,
    isAliveOnFarm,
    isInQuarantine,
    hasPendingUltrasoundRecord,
    isConfirmedPregnantDoe,
    isAlreadyInFlushing,
  ]);

  // 5. Vet Buck Check (BSE) eligibility:
  // Male, alive on farm, not quarantined, and meets buck breeding eligibility or already in conditioning
  const isBuckCheckEligible = useMemo(() => {
    if (!currentSelectedAnimal || currentSelectedAnimal.isKid || currentSelectedAnimal.gender !== 'Male') return false;
    if (!isAliveOnFarm || isInQuarantine) return false;
    return isBuckConditioningEligible(currentSelectedAnimal) || isAlreadyInConditioning;
  }, [currentSelectedAnimal, isAliveOnFarm, isInQuarantine, isAlreadyInConditioning]);

  // Existing weight logs for the currently selected animal (ordered newest first for display)
  const selectedAnimalWeightLogs = useMemo(() => {
    if (!currentSelectedAnimal) return [];
    const cleanTag = currentSelectedAnimal.tag.toUpperCase();
    const matchedGoat =
      currentSelectedAnimal.rawGoat ||
      goats.find(g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag);
    const logs = matchedGoat?.weight_logs ? [...matchedGoat.weight_logs] : [];
    return logs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [currentSelectedAnimal, goats]);

  // Action: Save & Calculate inline weight (records exact date + new weight into weight_logs with change & ADG)
  const handleSaveWeight = async () => {
    if (!currentSelectedAnimal || !isAliveOnFarm) return;
    const parsedWeight = parseFloat(weightInputStr);
    if (isNaN(parsedWeight) || parsedWeight <= 0) {
      showToast('Please enter a valid weight in kg', 'error');
      return;
    }
    const weighDate = weightDateVal || todayStr;
    const cleanTag = currentSelectedAnimal.tag;

    setIsSavingWeight(true);
    try {
      const targetKey = currentSelectedAnimal.rawGoat?.id || currentSelectedAnimal.tag_number || cleanTag;
      await addGoatWeightRecord(targetKey, parsedWeight, weighDate, `Weighed by ${actorName}`);

      // Compute feedback change from prior log if available
      const prevWeight = currentSelectedAnimal.weight_kg;
      const diffMsg =
        typeof prevWeight === 'number' && prevWeight > 0
          ? ` (${parsedWeight - prevWeight >= 0 ? '+' : ''}${(parsedWeight - prevWeight).toFixed(1)} kg)`
          : '';

      setSelectedAnimal(prev => (prev ? { ...prev, weight_kg: parsedWeight } : null));
      setWeightInputStr('');
      showToast(`Recorded ${parsedWeight} kg for #${cleanTag} on ${weighDate}${diffMsg}`, 'success');
    } catch {
      showToast('Could not save weight', 'error');
    } finally {
      setIsSavingWeight(false);
    }
  };

  // Action: Enroll Doe in Flushing
  const handleEnrollFlushing = async () => {
    if (!currentSelectedAnimal || !isAliveOnFarm || currentSelectedAnimal.gender !== 'Female') return;
    try {
      await addDoeFlushingRecord({
        doe_tag: currentSelectedAnimal.tag_number,
        start_date: todayStr,
        end_date: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        feeding_program: flushDiet,
        body_condition: flushTargetBCS >= 3.5 ? 'Good' : 'Moderate',
        status: 'Ongoing',
        notes: `Enrolled by ${actorName}. Target BCS: ${flushTargetBCS}`,
      });

      await logActivity(
        `Enrolled Doe #${currentSelectedAnimal.tag} into Flushing`,
        'Breeding',
        `Recorded by ${actorName}`
      );

      setShowFlushingForm(false);
      showToast(`Doe #${currentSelectedAnimal.tag} enrolled into flushing program`, 'success');
    } catch {
      showToast('Failed to enroll doe in flushing', 'error');
    }
  };

  // Action: Record Buck Conditioning
  const handleEnrollBuckPrep = async () => {
    if (!currentSelectedAnimal || !isAliveOnFarm || currentSelectedAnimal.gender !== 'Male') return;
    try {
      await addBuckConditioningRecord({
        buck_tag: currentSelectedAnimal.tag_number,
        start_date: todayStr,
        end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        body_condition: 'Good',
        health_status: 'Healthy',
        breeding_readiness: buckSoundness === 'Ready for Mating' ? 'Ready' : 'Conditioning',
        notes: `Enrolled by ${actorName}. Soundness: ${buckSoundness}. Diet: ${buckFeeding}`,
      });

      await logActivity(
        `Enrolled Buck #${currentSelectedAnimal.tag} into Conditioning`,
        'Breeding',
        `Recorded by ${actorName}`
      );

      setShowBuckPrepForm(false);
      showToast(`Buck #${currentSelectedAnimal.tag} enrolled into conditioning`, 'success');
    } catch {
      showToast('Failed to enroll buck in conditioning', 'error');
    }
  };

  const parsedWeightNum = parseFloat(weightInputStr);
  const canSubmitWeight = !isNaN(parsedWeightNum) && parsedWeightNum > 0 && !isSavingWeight;

  // Concise metadata line under animal tag header
  const headerSubtitle = useMemo(() => {
    if (!currentSelectedAnimal) return '';
    const parts: string[] = [];
    if (currentSelectedAnimal.breed) parts.push(currentSelectedAnimal.breed);
    if (currentSelectedAnimal.group) parts.push(currentSelectedAnimal.group);
    if (currentSelectedAnimal.dob) parts.push(formatGoatAge(currentSelectedAnimal.dob));
    if (currentSelectedAnimal.weight_kg) parts.push(`${currentSelectedAnimal.weight_kg} kg`);
    return parts.join(' · ');
  }, [currentSelectedAnimal]);

  return (
    <>
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 bg-gradient-to-r from-[#032D24] via-[#04382D] to-[#02231C] border-b border-[#0D6951] px-3.5 sm:px-6 py-2.5 shadow-sm">
        <div className="w-full flex items-center justify-between gap-3">
          {/* Left: Home icon + Dynamic Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onHomeClick || onMenuClick}
              className="p-1.5 text-white bg-[#095C47]/50 border border-[#0D6951] hover:bg-[#095C47] rounded-lg cursor-pointer transition-colors"
              aria-label="Home (Tasks)"
              title="Home (Tasks)"
            >
              <Home className="w-5 h-5 stroke-[2.2]" />
            </button>
            <h1 className="font-bold text-white text-base sm:text-lg leading-tight truncate border-l-[3px] border-[#34D399] pl-2.5">
              {title || 'Tasks'}
            </h1>
          </div>

          {/* Right: Search trigger, Notification bell with count badge, User avatar dropdown */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsSearchOpen(prev => {
                  const next = !prev;
                  if (next) {
                    setTimeout(() => {
                      searchInputRef.current?.focus();
                      setIsSearchFocused(true);
                    }, 50);
                  } else {
                    setIsSearchFocused(false);
                  }
                  return next;
                });
              }}
              className={`p-2 rounded-full transition-colors cursor-pointer border ${
                isSearchOpen
                  ? 'bg-[#10B981] text-white border-[#34D399] shadow-xs'
                  : 'text-white bg-[#095C47]/50 border-[#0D6951] hover:bg-[#095C47]'
              }`}
              title="Search animals"
            >
              <Search className="w-5 h-5 stroke-[2]" />
            </button>

            <button
              type="button"
              onClick={onNotificationClick}
              className="relative p-2 text-white bg-[#095C47]/50 border border-[#0D6951] rounded-full hover:bg-[#095C47] transition-colors cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-5 h-5 stroke-[2]" />
              {notificationCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-xs border-2 border-[#032D24] animate-pulse">
                  {notificationCount > 99 ? '99+' : notificationCount}
                </span>
              )}
            </button>

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(prev => !prev)}
                className="flex items-center gap-1.5 p-1 sm:pr-2.5 rounded-full bg-[#095C47]/50 hover:bg-[#095C47] transition-colors cursor-pointer border border-[#0D6951]"
              >
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full overflow-hidden border-2 border-[#34D399]/70 bg-[#04342C] shrink-0">
                  <img
                    src={user?.logo_url || '/app.png'}
                    alt={displayUserName}
                    className="w-full h-full object-cover"
                    onError={e => {
                      (e.target as HTMLImageElement).src = '/app.png';
                    }}
                  />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-white hidden xs:inline max-w-[90px] truncate">
                  {displayUserName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-white/90" />
              </button>

              {isUserMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-48 bg-white dark:bg-[#13201B] border border-emerald-200 dark:border-emerald-800 rounded-2xl shadow-xl py-1.5 z-50 text-xs">
                  <div className="px-3.5 py-2 border-b border-emerald-100 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/40">
                    <p className="font-bold text-black dark:text-white truncate">
                      {actorName}
                    </p>
                    <p className="text-[11px] text-stone-700 dark:text-white/80 capitalize">
                      {role === 'Vet' ? 'Veterinary Officer' : 'Farm Staff'}
                    </p>
                  </div>

                  {activeRole === 'Owner' && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        setActiveRole('Owner');
                      }}
                      className="w-full px-3.5 py-2 text-left hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 font-medium flex items-center gap-2 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-black dark:text-white" />
                      <span>Switch to Owner</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logout();
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-medium flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible Animal Search Bar */}
        {isSearchOpen && (
          <div ref={searchContainerRef} className="relative mt-2.5 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="relative">
              <Search className="w-4 h-4 text-white/85 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={e => {
                  setSearchQuery(e.target.value);
                  setIsSearchFocused(true);
                }}
                onFocus={() => setIsSearchFocused(true)}
                placeholder="Search animal by tag, name, breed (adult or kid)..."
                className="w-full pl-10 pr-9 py-2 bg-[#02231B] border border-[#0D6951] rounded-xl text-xs sm:text-sm text-white placeholder-white/70 focus:outline-none focus:ring-2 focus:ring-white/40 focus:bg-[#02231B] shadow-2xs transition-all font-medium"
              />
              <button
                type="button"
                onClick={() => {
                  if (searchQuery) {
                    setSearchQuery('');
                  } else {
                    setIsSearchOpen(false);
                  }
                  setIsSearchFocused(false);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/80 hover:text-white p-0.5 cursor-pointer"
                title="Close search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isSearchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-[#13201B] rounded-2xl border border-emerald-200 dark:border-emerald-800 shadow-2xl overflow-hidden max-h-80 overflow-y-auto z-50">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-stone-500 dark:text-stone-400">
                    No matching animals found for "{searchQuery}"
                  </div>
                ) : (
                  <div className="divide-y divide-emerald-100 dark:divide-emerald-900/60">
                    {searchResults.map(animal => (
                      <div
                        key={`${animal.isKid ? 'kid' : 'goat'}-${animal.id}`}
                        onClick={() => {
                          handleSelectAnimal(animal);
                          setIsSearchOpen(false);
                        }}
                        className="p-3 sm:p-3.5 hover:bg-stone-50 dark:hover:bg-stone-850 cursor-pointer flex items-center justify-between gap-3 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs sm:text-sm text-stone-900 dark:text-stone-100 font-mono">
                              #{animal.tag}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                animal.isKid
                                  ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                  : 'bg-stone-100 dark:bg-stone-800 text-black dark:text-white'
                              }`}
                            >
                              {animal.isKid ? 'Kid' : animal.group || 'Adult'}
                            </span>
                            {animal.name && (
                              <span className="text-xs text-stone-500 truncate">({animal.name})</span>
                            )}
                          </div>
                          <p className="text-[11px] text-stone-500 mt-0.5 truncate">
                            {animal.breed} · {animal.gender}
                            {animal.weight_kg ? ` · ${animal.weight_kg} kg` : ''}
                            {animal.dob ? ` · ${formatGoatAge(animal.dob)}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                            {animal.status}
                          </span>
                          <ChevronRight className="w-4 h-4 text-stone-400" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </header>

      {/* Animal Action Modal (Quick Frontline Pane) */}
      {currentSelectedAnimal && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150"
          onClick={handleCloseModal}
        >
          <div
            className="bg-white dark:bg-[#0D1412] border border-stone-200 dark:border-stone-800 rounded-3xl w-full max-w-md shadow-2xl p-5 sm:p-6 space-y-4 my-8"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-stone-100 dark:border-stone-800">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-lg font-extrabold text-black dark:text-white font-mono tracking-tight">
                    #{currentSelectedAnimal.tag}
                  </h3>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      currentSelectedAnimal.isKid
                        ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                        : 'bg-stone-100 dark:bg-stone-800 text-black dark:text-white'
                    }`}
                  >
                    {currentSelectedAnimal.isKid ? 'Kid' : currentSelectedAnimal.gender}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      isDeadOrDeceased || isPendingDeathConfirmation
                        ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
                        : isInQuarantine
                        ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300'
                        : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200'
                    }`}
                  >
                    {currentSelectedAnimal.status}
                  </span>
                </div>
                {headerSubtitle && (
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                    {headerSubtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg cursor-pointer shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Inline Log Weight Form (Screenshot 2: WEIGHT RECORD & AGE PERFORMANCE) */}
            {isEditingWeight ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-1 h-4 rounded-full bg-[#0F6E56] dark:bg-emerald-400" />
                    <span className="text-xs font-extrabold uppercase tracking-wide text-stone-900 dark:text-white">
                      Weight Record &amp; Age Performance
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingWeight(false);
                      setWeightInputStr('');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-bold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                </div>

                <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-400/75 dark:border-emerald-700 rounded-2xl space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-black dark:text-white mr-1">
                      <Scale className="w-4 h-4 shrink-0" />
                      <span>New Weigh-in:</span>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
                      <span>Date:</span>
                      <input
                        type="date"
                        value={weightDateVal}
                        onChange={e => setWeightDateVal(e.target.value)}
                        className="px-2 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-lg text-xs font-mono text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F6E56]"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
                      <span>Weight (kg):</span>
                      <input
                        type="number"
                        step="0.1"
                        min="0.5"
                        max="160"
                        value={weightInputStr}
                        onChange={e => setWeightInputStr(e.target.value)}
                        placeholder="e.g. 28.5"
                        autoFocus
                        className="w-24 px-2.5 py-1.5 bg-white dark:bg-stone-900 border-2 border-[#10B981] rounded-lg text-xs font-mono font-bold text-stone-900 dark:text-white placeholder:text-stone-400 focus:outline-none"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleSaveWeight}
                      disabled={!canSubmitWeight}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                        canSubmitWeight
                          ? 'bg-[#0F6E56] hover:bg-[#0B5643] text-white cursor-pointer shadow-2xs'
                          : 'bg-stone-400/70 dark:bg-stone-700 text-white/90 cursor-not-allowed'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isSavingWeight ? 'Saving...' : 'Save & Calculate'}</span>
                    </button>
                  </div>
                </div>

                {/* Real Recorded Weigh-in Logs with Calculated Gain & ADG */}
                {selectedAnimalWeightLogs.length > 0 && (
                  <div className="border border-stone-200 dark:border-stone-800 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-[#0F6E56] text-white font-bold uppercase">
                        <tr>
                          <th className="py-1.5 px-2.5">Date</th>
                          <th className="py-1.5 px-2.5">Weight</th>
                          <th className="py-1.5 px-2.5">Change</th>
                          <th className="py-1.5 px-2.5 text-right">ADG</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 dark:divide-stone-800 bg-white dark:bg-[#131F1A]">
                        {selectedAnimalWeightLogs.slice(0, 5).map((log, idx) => (
                          <tr
                            key={log.id || `${log.date}-${idx}`}
                            className={idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : ''}
                          >
                            <td className="py-1.5 px-2.5 font-mono text-stone-700 dark:text-stone-300">
                              {log.date}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono font-bold text-stone-900 dark:text-white">
                              {log.weight_kg} kg
                            </td>
                            <td
                              className={`py-1.5 px-2.5 font-mono font-semibold ${
                                typeof log.change_kg === 'number'
                                  ? log.change_kg >= 0
                                    ? 'text-black dark:text-white'
                                    : 'text-rose-600 dark:text-rose-400'
                                  : 'text-stone-400'
                              }`}
                            >
                              {typeof log.change_kg === 'number'
                                ? `${log.change_kg >= 0 ? '+' : ''}${log.change_kg} kg`
                                : '—'}
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-mono text-stone-600 dark:text-stone-300">
                              {typeof log.daily_gain_g === 'number' ? `${log.daily_gain_g} g/d` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : showFlushingForm ? (
              /* Inline Flushing Form for Eligible Doe */
              <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-black dark:text-white">
                    Enroll Doe #{currentSelectedAnimal.tag} into Flushing
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowFlushingForm(false)}
                    className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Feeding Protocol
                  </label>
                  <input
                    type="text"
                    value={flushDiet}
                    onChange={e => setFlushDiet(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-stone-800 border border-emerald-300 dark:border-emerald-700 rounded-xl text-stone-900 dark:text-stone-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleEnrollFlushing}
                  className="w-full py-2 bg-[#0F6E56] hover:bg-[#0B5643] text-white rounded-xl text-xs font-bold cursor-pointer shadow-2xs"
                >
                  Confirm Flushing Enrollment
                </button>
              </div>
            ) : showBuckPrepForm ? (
              /* Inline Buck Conditioning Form for Eligible Buck */
              <div className="p-3.5 bg-blue-50 dark:bg-blue-950/40 rounded-2xl border border-blue-200 dark:border-blue-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-blue-900 dark:text-blue-200">
                    Enroll Buck #{currentSelectedAnimal.tag} into Conditioning
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowBuckPrepForm(false)}
                    className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 text-xs font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-blue-800 dark:text-blue-300 mb-1">
                    Breeding Readiness
                  </label>
                  <select
                    value={buckSoundness}
                    onChange={e => setBuckSoundness(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-stone-800 border border-blue-300 dark:border-blue-700 rounded-xl text-stone-900 dark:text-stone-100"
                  >
                    <option value="Conditioning">In Conditioning</option>
                    <option value="Ready for Mating">Ready for Mating</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleEnrollBuckPrep}
                  className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-2xs"
                >
                  Confirm Buck Conditioning
                </button>
              </div>
            ) : (isAliveOnFarm || (role === 'Vet' && isPendingDeathConfirmation)) ? (
              /* Vertical Role-Specific & Strictly Eligibility-Gated Action List */
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 px-1 pb-1">
                  {role === 'Vet' ? 'Clinical Actions' : 'Select an Action'}
                </div>

                {role === 'Staff' ? (
                  <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                    {isAliveOnFarm && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateToHealth(currentSelectedAnimal.tag_number, currentSelectedAnimal);
                          handleCloseModal();
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-black dark:text-white flex items-center justify-center shrink-0">
                            <Stethoscope className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Report Sick
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Record a health concern
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-black dark:group-hover:text-white transition-colors shrink-0" />
                      </button>
                    )}

                    {isAliveOnFarm && (
                      <button
                        type="button"
                        onClick={() => {
                          setWeightDateVal(todayStr);
                          setWeightInputStr('');
                          setIsEditingWeight(true);
                          setShowFlushingForm(false);
                          setShowBuckPrepForm(false);
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-black dark:text-white flex items-center justify-center shrink-0">
                            <Scale className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Log Weight
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Record the latest weight
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-black dark:group-hover:text-white transition-colors shrink-0" />
                      </button>
                    )}

                    {isAliveOnFarm &&
                      isFlushingEligible(currentSelectedAnimal) &&
                      !isAlreadyInFlushing && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowFlushingForm(true);
                            setShowBuckPrepForm(false);
                            setIsEditingWeight(false);
                          }}
                          className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-black dark:text-white flex items-center justify-center shrink-0">
                              <Sparkles className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                                Doe Flushing
                              </div>
                              <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                                Enroll doe in pre-breeding flushing
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-black dark:group-hover:text-white transition-colors shrink-0" />
                        </button>
                      )}

                    {isAliveOnFarm &&
                      isBuckConditioningEligible(currentSelectedAnimal) &&
                      !isAlreadyInConditioning && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowBuckPrepForm(true);
                            setShowFlushingForm(false);
                            setIsEditingWeight(false);
                          }}
                          className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                              <Shield className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                                Buck Conditioning
                              </div>
                              <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                                Enroll buck in breeding prep
                              </div>
                            </div>
                          </div>
                          <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-blue-600 transition-colors shrink-0" />
                        </button>
                      )}

                    {isMatingEligible && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onNavigateToMating) {
                            onNavigateToMating(currentSelectedAnimal.tag_number, currentSelectedAnimal);
                          }
                          handleCloseModal();
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-black dark:text-white flex items-center justify-center shrink-0">
                            <GitMerge className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Log Mating
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Record breeding activity
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-black dark:group-hover:text-white transition-colors shrink-0" />
                      </button>
                    )}

                    {isAliveOnFarm && isConfirmedPregnantDoe && onRecordBirth && (
                      <button
                        type="button"
                        onClick={() => {
                          onRecordBirth(currentSelectedAnimal.tag_number, activePregnancyRecord);
                          handleCloseModal();
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-black dark:text-white flex items-center justify-center shrink-0">
                            <Baby className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Record Birth
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Record delivery and newborn kids
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-black dark:group-hover:text-white transition-colors shrink-0" />
                      </button>
                    )}

                    {isAliveOnFarm && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateToMortality(currentSelectedAnimal.tag_number, currentSelectedAnimal);
                          handleCloseModal();
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-rose-50/60 dark:hover:bg-rose-950/20 rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                            <Skull className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Report Mortality
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Submit a mortality report
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-rose-500 transition-colors shrink-0" />
                      </button>
                    )}

                  </div>
                ) : (
                  /* VET ACTIONS */
                  <div className="divide-y divide-stone-100 dark:divide-stone-800/80">
                    {isAliveOnFarm && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateToHealth(currentSelectedAnimal.tag_number, currentSelectedAnimal);
                          handleCloseModal();
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-black dark:text-white flex items-center justify-center shrink-0">
                            <Stethoscope className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Health Check
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Assess health and record findings
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-black dark:group-hover:text-white transition-colors shrink-0" />
                      </button>
                    )}

                    {isAliveOnFarm && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onNavigateToVaccinate) {
                            onNavigateToVaccinate(currentSelectedAnimal.tag_number, currentSelectedAnimal);
                          } else {
                            onNavigateToHealth(currentSelectedAnimal.tag_number, currentSelectedAnimal);
                          }
                          handleCloseModal();
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-black dark:text-white flex items-center justify-center shrink-0">
                            <Syringe className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Vaccinate
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Record vaccine administration
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-black dark:group-hover:text-white transition-colors shrink-0" />
                      </button>
                    )}

                    {isAliveOnFarm && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onNavigateToQuarantine) {
                            onNavigateToQuarantine(currentSelectedAnimal.tag_number, currentSelectedAnimal);
                          } else {
                            onNavigateToHealth(currentSelectedAnimal.tag_number, currentSelectedAnimal);
                          }
                          handleCloseModal();
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                            <Shield className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Quarantine
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Manage isolation and monitoring
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-amber-600 transition-colors shrink-0" />
                      </button>
                    )}

                    {isUltrasoundEligible && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onNavigateToUltrasound) {
                            onNavigateToUltrasound(currentSelectedAnimal.tag_number, currentSelectedAnimal);
                          }
                          handleCloseModal();
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-black dark:text-white flex items-center justify-center shrink-0">
                            <ScanLine className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Ultrasound
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Perform pregnancy examination
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-black dark:group-hover:text-white transition-colors shrink-0" />
                      </button>
                    )}

                    {isBuckCheckEligible && (
                      <button
                        type="button"
                        onClick={() => {
                          if (onNavigateToBuckPrep) {
                            onNavigateToBuckPrep(currentSelectedAnimal.tag_number);
                          }
                          handleCloseModal();
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-stone-50 dark:hover:bg-white/[0.03] rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                            <Sparkles className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Buck Check (BSE)
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Evaluate breeding soundness
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-blue-600 transition-colors shrink-0" />
                      </button>
                    )}

                    {isPendingDeathConfirmation && (
                      <button
                        type="button"
                        onClick={() => {
                          onNavigateToMortality(currentSelectedAnimal.tag_number, currentSelectedAnimal);
                          handleCloseModal();
                        }}
                        className="w-full py-3 px-1.5 flex items-center justify-between gap-3 hover:bg-rose-50/60 dark:hover:bg-rose-950/20 rounded-xl transition-colors cursor-pointer text-left group"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                            <Skull className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-stone-900 dark:text-white leading-tight">
                              Confirm Death
                            </div>
                            <div className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              Review and confirm mortality
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-rose-500 transition-colors shrink-0" />
                      </button>
                    )}

                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
};
