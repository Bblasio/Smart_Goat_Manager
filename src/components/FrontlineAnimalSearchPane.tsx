import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { GoatRecord, KidGrowthRecord, BreedingRecord } from '../types';
import { AnimalRecordDetailModal } from './AnimalRecordDetailModal';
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
} from 'lucide-react';
import { formatGoatAge, getGoatAgeInMonths } from '../utils/dateHelper';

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
  onNavigateToFlushing,
  onNavigateToBuckPrep,
  onRecordBirth,
  onSelectGoatRecord,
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
    kidGrowthRecords,
    breeding,
    doeFlushingRecords,
    buckConditioningRecords,
    updateGoat,
    updateKidGrowthRecord,
    addDoeFlushingRecord,
    addBuckConditioningRecord,
    logActivity,
  } = useFarm();
  const { showToast } = useToast();

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedAnimal, setSelectedAnimal] = useState<UnifiedAnimal | null>(null);
  const [resolvedGoatForModal, setResolvedGoatForModal] = useState<GoatRecord | null>(null);
  const [profileModalGoat, setProfileModalGoat] = useState<GoatRecord | null>(null);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  // Sync external selection override
  useEffect(() => {
    if (selectedAnimalOverride) {
      handleSelectAnimal(selectedAnimalOverride);
    }
  }, [selectedAnimalOverride]);

  // Inline action states inside the modal
  const [isEditingWeight, setIsEditingWeight] = useState(false);
  const [weightInputVal, setWeightInputVal] = useState<number>(0);

  const [showFlushingForm, setShowFlushingForm] = useState(false);
  const [flushDiet, setFlushDiet] = useState('High-protein alfalfa + 300g concentrate/day');
  const [flushTargetBCS, setFlushTargetBCS] = useState(3.5);

  const [showBuckPrepForm, setShowBuckPrepForm] = useState(false);
  const [buckSoundness, setBuckSoundness] = useState('Sound / Healthy');
  const [buckFeeding, setBuckFeeding] = useState('High-protein ration');

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const actorName = activeStaffUser?.full_name || (role === 'Vet' ? 'Veterinary Officer' : 'Farm Staff');
  const displayUserName = activeStaffUser?.full_name || farmName || 'Lula';

  // Build unified registry of all animals (adults + kids)
  const allUnifiedAnimals = useMemo<UnifiedAnimal[]>(() => {
    const list: UnifiedAnimal[] = [];
    const seenTags = new Set<string>();

    // 1. Adult goats
    (goats || []).forEach(g => {
      const cleanTag = (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase();
      if (cleanTag) seenTags.add(cleanTag);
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
        status: g.status || 'Active',
        group: g.group ? `Group ${g.group}` : 'Herd',
        dam_tag: g.dam_tag,
        sire_tag: g.sire_tag,
        notes: g.notes,
        rawGoat: g,
      });
    });

    // 2. Nursery kids
    (kidGrowthRecords || []).forEach(k => {
      const cleanTag = (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase();
      if (cleanTag && seenTags.has(cleanTag)) return;
      if (cleanTag) seenTags.add(cleanTag);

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
        status: k.status || 'Nursing',
        group: 'Nursery',
        dam_tag: k.dam_tag,
        sire_tag: k.sire_tag,
        notes: k.notes,
        rawKid: k,
      });
    });

    return list;
  }, [goats, kidGrowthRecords]);

  // Live filter based on query
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allUnifiedAnimals
      .filter(a => {
        const tagMatch = a.tag.toLowerCase().includes(q);
        const nameMatch = a.name && a.name.toLowerCase().includes(q);
        const breedMatch = a.breed.toLowerCase().includes(q);
        const groupMatch = a.group && a.group.toLowerCase().includes(q);
        const statusMatch = a.status.toLowerCase().includes(q);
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
    setShowFlushingForm(false);
    setShowBuckPrepForm(false);
    setWeightInputVal(animal.weight_kg || 0);

    let targetGoat: GoatRecord | undefined;
    if (animal.rawGoat) {
      targetGoat = animal.rawGoat;
    } else {
      const cleanTag = animal.tag.replace(/^#+/, '').trim().toUpperCase();
      targetGoat = goats.find(g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag);
      if (!targetGoat) {
        targetGoat = {
          id: animal.id,
          tag_number: animal.tag,
          name: animal.name || `Kid #${animal.tag}`,
          breed: animal.breed || 'Galla',
          gender: (animal.gender as any) || 'Female',
          dob: animal.dob || todayStr,
          weight_kg: animal.weight_kg || 4,
          dam_tag: animal.dam_tag,
          sire_tag: animal.sire_tag,
          status: (animal.status as any) || 'Active',
          group: animal.group || 'Nursery',
          created_at: animal.rawKid?.created_at || animal.dob || todayStr,
        };
      }
    }

    if (targetGoat) {
      setResolvedGoatForModal(targetGoat);
      if (onSelectGoatRecord) {
        onSelectGoatRecord(targetGoat);
      }
    }
  };

  const handleCloseModal = () => {
    setSelectedAnimal(null);
    setResolvedGoatForModal(null);
    setProfileModalGoat(null);
    setIsEditingWeight(false);
    setShowFlushingForm(false);
    setShowBuckPrepForm(false);
    if (onClearSelectedAnimalOverride) {
      onClearSelectedAnimalOverride();
    }
  };

  // Pre-breeding condition checks:
  // 1. Doe Flushing: Female, Active status, not pregnant, Age >= 12 months, Weight >= 25 kg
  const isFlushingEligible = (animal: UnifiedAnimal): boolean => {
    if (animal.isKid) return false;
    const g = animal.rawGoat;
    if (!g) return false;
    const st = (g.status || 'Active').toLowerCase();
    if (st !== 'active') return false;
    if (g.gender !== 'Female') return false;
    if (isPregnantDoe) return false;

    if (g.dob) {
      const ageMonths = getGoatAgeInMonths(g.dob);
      if (ageMonths !== null && ageMonths < 12) return false;
    }

    const wt = g.weight_kg;
    if (wt !== undefined && wt !== null && wt > 0 && wt < 25) return false;

    return true;
  };

  // 2. Buck Conditioning: Male, Active status, Age >= 12 months, Weight >= 35 kg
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

    return true;
  };

  // 3. Pregnancy check: Female, and in the pregnant list or status is Pregnant
  const activePregnancyRecord = useMemo<BreedingRecord | null>(() => {
    if (!selectedAnimal || selectedAnimal.isKid || selectedAnimal.gender !== 'Female') return null;
    const cleanTag = selectedAnimal.tag.toUpperCase();

    const matched = (breeding || []).find(b => {
      const fTag = (b.female_id || '').replace(/^#+/, '').trim().toUpperCase();
      const st = (b.status || '').toLowerCase();
      const isDoe = fTag === cleanTag;
      const isDeliveredOrFailed = st === 'delivered' || st === 'failed';
      return isDoe && !isDeliveredOrFailed;
    });

    return matched || null;
  }, [selectedAnimal, breeding]);

  const isPregnantDoe = useMemo<boolean>(() => {
    if (!selectedAnimal || selectedAnimal.isKid || selectedAnimal.gender !== 'Female') return false;
    const st = (selectedAnimal.status || '').toLowerCase();
    if (st === 'pregnant') return true;
    return Boolean(activePregnancyRecord);
  }, [selectedAnimal, activePregnancyRecord]);

  // Pre-breeding enrollment status
  const isAlreadyInFlushing = useMemo(() => {
    if (!selectedAnimal || selectedAnimal.isKid || selectedAnimal.gender !== 'Female') return false;
    const cleanTag = selectedAnimal.tag.toUpperCase();
    return (doeFlushingRecords || []).some(
      r => r.doe_tag.replace(/^#+/, '').trim().toUpperCase() === cleanTag
    );
  }, [selectedAnimal, doeFlushingRecords]);

  const isAlreadyInConditioning = useMemo(() => {
    if (!selectedAnimal || selectedAnimal.isKid || selectedAnimal.gender !== 'Male') return false;
    const cleanTag = selectedAnimal.tag.toUpperCase();
    return (buckConditioningRecords || []).some(
      r => r.buck_tag.replace(/^#+/, '').trim().toUpperCase() === cleanTag
    );
  }, [selectedAnimal, buckConditioningRecords]);

  // Action: Save inline weight
  const handleSaveWeight = async () => {
    if (!selectedAnimal || weightInputVal <= 0) {
      showToast('Please enter a valid weight', 'error');
      return;
    }
    const cleanTag = selectedAnimal.tag;
    try {
      if (selectedAnimal.isKid && selectedAnimal.rawKid) {
        await updateKidGrowthRecord(selectedAnimal.rawKid.id, {
          thirty_day_weight_kg: weightInputVal,
        });
        const matchedGoat = goats.find(
          g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag.toUpperCase()
        );
        if (matchedGoat) {
          await updateGoat(matchedGoat.id, { weight_kg: weightInputVal });
        }
      } else if (selectedAnimal.rawGoat) {
        await updateGoat(selectedAnimal.rawGoat.id, { weight_kg: weightInputVal });
      }

      await logActivity(
        `Weighed #${cleanTag}: updated to ${weightInputVal} kg`,
        'Task',
        `Recorded by ${actorName}`
      );

      setSelectedAnimal(prev => (prev ? { ...prev, weight_kg: weightInputVal } : null));
      setIsEditingWeight(false);
      showToast(`Weight updated to ${weightInputVal} kg for #${cleanTag}`, 'success');
    } catch {
      showToast('Could not save weight', 'error');
    }
  };

  // Action: Enroll Doe in Flushing
  const handleEnrollFlushing = async () => {
    if (!selectedAnimal || selectedAnimal.gender !== 'Female') return;
    try {
      await addDoeFlushingRecord({
        doe_tag: selectedAnimal.tag_number,
        start_date: todayStr,
        end_date: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        feeding_program: flushDiet,
        body_condition: flushTargetBCS >= 3.5 ? 'Good' : 'Moderate',
        status: 'Ongoing',
        notes: `Enrolled by ${actorName}. Target BCS: ${flushTargetBCS}`,
      });

      await logActivity(
        `Enrolled Doe #${selectedAnimal.tag} into Flushing`,
        'Breeding',
        `Recorded by ${actorName}`
      );

      setShowFlushingForm(false);
      showToast(`Doe #${selectedAnimal.tag} enrolled into flushing program`, 'success');
    } catch {
      showToast('Failed to enroll doe in flushing', 'error');
    }
  };

  // Action: Record Buck Conditioning
  const handleEnrollBuckPrep = async () => {
    if (!selectedAnimal || selectedAnimal.gender !== 'Male') return;
    try {
      await addBuckConditioningRecord({
        buck_tag: selectedAnimal.tag_number,
        start_date: todayStr,
        end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        body_condition: 'Good',
        health_status: 'Healthy',
        breeding_readiness: buckSoundness === 'Ready for Mating' ? 'Ready' : 'Conditioning',
        notes: `Enrolled by ${actorName}. Soundness: ${buckSoundness}. Diet: ${buckFeeding}`,
      });

      await logActivity(
        `Enrolled Buck #${selectedAnimal.tag} into Conditioning`,
        'Breeding',
        `Recorded by ${actorName}`
      );

      setShowBuckPrepForm(false);
      showToast(`Buck #${selectedAnimal.tag} enrolled into conditioning`, 'success');
    } catch {
      showToast('Failed to enroll buck in conditioning', 'error');
    }
  };

  return (
    <>
      {/* Top Header Bar adopting the user's screenshot layout */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#181a19]/95 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-800/80 px-3.5 sm:px-6 py-2.5 shadow-2xs">
        <div className="w-full flex items-center justify-between gap-3">
          {/* Left: Home icon + Dynamic Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onHomeClick || onMenuClick}
              className="p-1.5 text-stone-600 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer transition-colors"
              aria-label="Home (Tasks)"
              title="Home (Tasks)"
            >
              <Home className="w-5 h-5 stroke-[2.2]" />
            </button>
            <h1 className="font-bold text-stone-900 dark:text-stone-100 text-base sm:text-lg leading-tight truncate">
              {title || 'Tasks'}
            </h1>
          </div>

          {/* Right: Search trigger, Notification bell with count badge, User avatar dropdown */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Search Icon button (toggles collapsible search input) */}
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
              className={`p-2 rounded-full transition-colors cursor-pointer ${
                isSearchOpen
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
              title="Search animals"
            >
              <Search className="w-5 h-5 stroke-[2]" />
            </button>

            {/* Notification Bell with Badge */}
            <button
              type="button"
              onClick={onNotificationClick}
              className="relative p-2 text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-100 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              title="Notifications"
            >
              <Bell className="w-5 h-5 stroke-[2]" />
              {notificationCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-black flex items-center justify-center shadow-xs border-2 border-white dark:border-[#181a19] animate-pulse">
                  {notificationCount > 99 ? '99+' : notificationCount}
                </span>
              )}
            </button>

            {/* User Avatar + Dropdown Pill */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(prev => !prev)}
                className="flex items-center gap-1.5 p-1 sm:pr-2.5 rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer border border-stone-200 dark:border-stone-700/80"
              >
                <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full overflow-hidden border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/40 shrink-0">
                  <img
                    src={user?.logo_url || '/app.png'}
                    alt={displayUserName}
                    className="w-full h-full object-cover"
                    onError={e => {
                      (e.target as HTMLImageElement).src = '/app.png';
                    }}
                  />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-stone-800 dark:text-stone-200 hidden xs:inline max-w-[90px] truncate">
                  {displayUserName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-stone-400" />
              </button>

              {/* User Dropdown Menu */}
              {isUserMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-48 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xl py-1.5 z-50 text-xs">
                  <div className="px-3.5 py-2 border-b border-stone-100 dark:border-stone-800">
                    <p className="font-bold text-stone-900 dark:text-stone-100 truncate">
                      {actorName}
                    </p>
                    <p className="text-[11px] text-stone-500 capitalize">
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
                      className="w-full px-3.5 py-2 text-left hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium flex items-center gap-2 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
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

        {/* Collapsible Animal Search Bar - rendered only when user clicks search icon */}
        {isSearchOpen && (
          <div ref={searchContainerRef} className="relative mt-2.5 animate-in fade-in slide-in-from-top-1 duration-150">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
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
                className="w-full pl-10 pr-9 py-2 bg-stone-100/90 dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 rounded-xl text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-emerald-400 focus:bg-white dark:focus:bg-stone-850 shadow-2xs transition-all font-medium"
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
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 p-0.5 cursor-pointer"
                title="Close search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Search Results Dropdown */}
            {isSearchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xl overflow-hidden max-h-80 overflow-y-auto z-50">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-center text-xs text-stone-500 dark:text-stone-400">
                    No matching animals found for "{searchQuery}"
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 dark:divide-stone-800/60">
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
                                  : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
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
      {selectedAnimal && !profileModalGoat && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl w-full max-w-md shadow-2xl p-5 sm:p-6 space-y-4 my-8">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 font-mono">
                    #{selectedAnimal.tag}
                  </h3>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                      selectedAnimal.isKid
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    }`}
                  >
                    {selectedAnimal.isKid ? 'Kid' : selectedAnimal.gender}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                    {selectedAnimal.status}
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-1">
                  {selectedAnimal.breed} • {selectedAnimal.group || 'Herd'}
                  {selectedAnimal.dob ? ` • ${formatGoatAge(selectedAnimal.dob)}` : ''}
                  {selectedAnimal.weight_kg ? ` • ${selectedAnimal.weight_kg} kg` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 rounded-lg cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Inline Weight Editor */}
            {isEditingWeight ? (
              <div className="p-3.5 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-750 space-y-2">
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                  Update Live Weight (kg)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="160"
                    value={weightInputVal || ''}
                    onChange={e => setWeightInputVal(parseFloat(e.target.value) || 0)}
                    placeholder="Enter weight in kg"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleSaveWeight}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shrink-0 cursor-pointer shadow-2xs"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingWeight(false)}
                    className="px-3 py-2 bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300 rounded-xl text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : null}

            {/* Inline Flushing Form for Eligible Doe */}
            {showFlushingForm && (
              <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    Enroll Doe #{selectedAnimal.tag} into Flushing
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
                  <label className="block text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 mb-1">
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
                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer shadow-2xs"
                >
                  Confirm Flushing Enrollment
                </button>
              </div>
            )}

            {/* Inline Buck Conditioning Form for Eligible Buck */}
            {showBuckPrepForm && (
              <div className="p-3.5 bg-blue-50 dark:bg-blue-950/40 rounded-2xl border border-blue-200 dark:border-blue-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-blue-900 dark:text-blue-200">
                    Enroll Buck #{selectedAnimal.tag} into Conditioning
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
            )}

            {/* Primary Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {/* 1. View Details */}
              <button
                type="button"
                onClick={() => {
                  if (resolvedGoatForModal) {
                    setProfileModalGoat(resolvedGoatForModal);
                  }
                }}
                className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 flex flex-col items-center justify-center gap-1.5 cursor-pointer text-xs font-bold transition-colors shadow-2xs"
              >
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>View Details</span>
              </button>

              {/* 2. Log Weight */}
              <button
                type="button"
                onClick={() => {
                  setWeightInputVal(selectedAnimal.weight_kg || 0);
                  setIsEditingWeight(prev => !prev);
                  setShowFlushingForm(false);
                  setShowBuckPrepForm(false);
                }}
                className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 flex flex-col items-center justify-center gap-1.5 cursor-pointer text-xs font-bold transition-colors shadow-2xs"
              >
                <Scale className="w-4 h-4 text-emerald-600" />
                <span>Log Weight</span>
              </button>

              {/* 3. Health / Report Sick */}
              <button
                type="button"
                onClick={() => {
                  onNavigateToHealth(selectedAnimal.tag_number, selectedAnimal);
                  handleCloseModal();
                }}
                className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 flex flex-col items-center justify-center gap-1.5 cursor-pointer text-xs font-bold transition-colors shadow-2xs"
              >
                <Stethoscope className="w-4 h-4 text-teal-600" />
                <span>Health Check</span>
              </button>

              {/* 4. Mortality */}
              <button
                type="button"
                onClick={() => {
                  onNavigateToMortality(selectedAnimal.tag_number, selectedAnimal);
                  handleCloseModal();
                }}
                className="p-3 rounded-2xl border border-stone-200 dark:border-stone-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-stone-800 dark:text-stone-200 hover:text-rose-600 flex flex-col items-center justify-center gap-1.5 cursor-pointer text-xs font-bold transition-colors shadow-2xs"
              >
                <Skull className="w-4 h-4 text-rose-500" />
                <span>Report Mortality</span>
              </button>
            </div>

            {/* Pre-Breeding Condition Action Section */}
            {/* If Female meets conditions: Flushing */}
            {isFlushingEligible(selectedAnimal) && (
              <div className="pt-2">
                {isAlreadyInFlushing ? (
                  <div className="w-full p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold text-center flex items-center justify-center gap-2">
                    <Check className="w-4 h-4" />
                    <span>Enrolled in Pre-Breeding Flushing</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowFlushingForm(prev => !prev);
                      setShowBuckPrepForm(false);
                      setIsEditingWeight(false);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-2xs transition-colors"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Flushing for Female</span>
                  </button>
                )}
              </div>
            )}

            {/* If Male meets conditions: Buck Conditioning */}
            {isBuckConditioningEligible(selectedAnimal) && (
              <div className="pt-2">
                {isAlreadyInConditioning ? (
                  <div className="w-full p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300 text-xs font-bold text-center flex items-center justify-center gap-2">
                    <Check className="w-4 h-4" />
                    <span>In Buck Conditioning</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowBuckPrepForm(prev => !prev);
                      setShowFlushingForm(false);
                      setIsEditingWeight(false);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-2xs transition-colors"
                  >
                    <Shield className="w-4 h-4" />
                    <span>Buck Conditioning</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Animal Record & Weigh-in Profile Modal (matching owner profile) */}
      <AnimalRecordDetailModal
        isOpen={Boolean(profileModalGoat)}
        onClose={handleCloseModal}
        goat={profileModalGoat}
        onSelectGoatByTag={(tagNumber) => {
          const found = goats.find(
            g => (g.tag_number || '').replace(/^#+/, '').trim().toLowerCase() === tagNumber.replace(/^#+/, '').trim().toLowerCase()
          );
          if (found) {
            setProfileModalGoat(found);
          }
        }}
      />
    </>
  );
};
