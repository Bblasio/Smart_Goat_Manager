import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useUnits } from '../context/UnitsContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { KidGrowthRecord } from '../types';
import { Pagination } from './Pagination';
import {
  PawPrint,
  Scale,
  Calendar,
  TrendingUp,
  Plus,
  Search,
  Filter,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Heart,
  ChevronRight,
  ArrowUpRight,
  ShieldCheck,
  Award,
  GitFork,
  UserCheck,
  Baby,
  X,
} from 'lucide-react';
import { PedigreeTreeModal } from './PedigreeTreeModal';
import { KidGrowthTrajectoryModal } from './KidGrowthTrajectoryModal';

interface KidGrowthTrackerProps {}

export const KidGrowthTracker: React.FC<KidGrowthTrackerProps> = () => {
  const {
    kidGrowthRecords,
    addKidGrowthRecord,
    updateKidGrowthRecord,
    deleteKidGrowthRecord,
    goats,
    addGoat,
    updateGoat,
    breeding,
    updateBreeding,
    activeRole,
    logActivity,
  } = useFarm();
  const { runWithLoading } = useActionLoading();
  const { confirmDelete } = useConfirmDialog();
  const isOwner = activeRole === 'Owner';
  const { showToast } = useToast();
  const { weightUnit, formatWeight } = useUnits();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'Nursing' | 'Weaned' | 'Sold' | 'Retained'>('all');
  const [breedFilter, setBreedFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<'tag' | 'breed' | 'dob' | 'birth_weight' | 'status' | 'adg'>('tag');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [showWeanModal, setShowWeanModal] = useState(false);
  const [selectedKid, setSelectedKid] = useState<KidGrowthRecord | null>(null);
  const [selectedTrajectoryKid, setSelectedTrajectoryKid] = useState<KidGrowthRecord | null>(null);
  const [selectedPedigreeKid, setSelectedPedigreeKid] = useState<KidGrowthRecord | null>(null);

  // Simple Add Kid to Kids Registry State
  const [showAddKidModal, setShowAddKidModal] = useState(false);
  const [kidMotherTag, setKidMotherTag] = useState('');
  const [kidFatherTag, setKidFatherTag] = useState('');
  const [kidTagNumber, setKidTagNumber] = useState('');
  const [kidDob, setKidDob] = useState(() => new Date().toISOString().split('T')[0]);
  const [kidGender, setKidGender] = useState<'Male' | 'Female'>('Female');
  const [kidBirthWeight, setKidBirthWeight] = useState<string>('3.2');
  const [kidCurrentWeight, setKidCurrentWeight] = useState<string>('3.2');

  const availableMotherOptions = useMemo(() => {
    return goats.filter(
      g => g.gender === 'Female' && g.status !== 'Dead' && g.status !== 'Deceased' && g.status !== 'Sold'
    );
  }, [goats]);

  const availableFatherOptions = useMemo(() => {
    return goats.filter(
      g => g.gender === 'Male' && g.status !== 'Dead' && g.status !== 'Deceased' && g.status !== 'Sold'
    );
  }, [goats]);

  const handleSaveNewKid = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKidTag = kidTagNumber.trim().replace(/^#+/, '').toUpperCase();
    if (!cleanKidTag) {
      showToast('Enter a kid tag number', 'error');
      return;
    }

    const alreadyExistsInNursery = kidGrowthRecords.some(k => k.kid_tag.toUpperCase() === cleanKidTag);
    if (alreadyExistsInNursery) {
      showToast(`Kid #${cleanKidTag} already exists in the kids registry.`, 'error');
      return;
    }

    const cleanMotherTag = kidMotherTag.trim().replace(/^#+/, '').toUpperCase();
    const cleanFatherTag = kidFatherTag.trim().replace(/^#+/, '').toUpperCase();
    const birthWt = parseFloat(kidBirthWeight) || 3.0;
    const currentWt = parseFloat(kidCurrentWeight) || birthWt;

    const motherGoat = goats.find(g => g.tag_number.toUpperCase() === cleanMotherTag);
    const fatherGoat = goats.find(g => g.tag_number.toUpperCase() === cleanFatherTag);
    const breed = motherGoat?.breed || fatherGoat?.breed || 'Boer';

    await runWithLoading(
      async () => {
        // Enrolls kid ONLY into the kids registry (nursery).
        // Farm adult herd records remain intact until kid is explicitly released to the herd.
        await addKidGrowthRecord({
          kid_tag: cleanKidTag,
          kid_name: `Kid ${cleanKidTag}`,
          gender: kidGender,
          breed,
          dob: kidDob,
          dam_tag: cleanMotherTag || undefined,
          dam_name: motherGoat?.name,
          sire_tag: cleanFatherTag || undefined,
          sire_name: fatherGoat?.name,
          birth_weight_kg: birthWt,
          thirty_day_weight_kg: currentWt,
          status: 'Nursing',
        });

        await logActivity(
          `Registered kid #${cleanKidTag} to kids registry (Mother: #${cleanMotherTag || 'N/A'}, Father: #${cleanFatherTag || 'N/A'}, Birth: ${birthWt}kg, Current: ${currentWt}kg)`,
          'Breeding'
        );

        showToast(`Kid #${cleanKidTag} added to kids registry`, 'success');
        setShowAddKidModal(false);
        setKidTagNumber('');
        setKidMotherTag('');
        setKidFatherTag('');
        setKidBirthWeight('3.2');
        setKidCurrentWeight('3.2');
      },
      'Registering Kid...',
      `Adding #${cleanKidTag} to nursery records`
    );
  };

  const todayStr = new Date().toISOString().split('T')[0];

  // Release to Herd Modal State
  const [kidToRelease, setKidToRelease] = useState<KidGrowthRecord | null>(null);
  const [releaseGroup, setReleaseGroup] = useState<string>('Group A');
  const [customReleaseGroup, setCustomReleaseGroup] = useState<string>('');
  const [weanTargetGroup, setWeanTargetGroup] = useState<string>('Group A');

  // Farm groups available for herd assignment
  const availableFarmGroups = useMemo(() => {
    const groupSet = new Set<string>();
    ['Group A', 'Group B', 'Group C', 'Group D', 'Group E'].forEach(g => groupSet.add(g));
    goats.forEach(g => {
      if (g.group && typeof g.group === 'string' && g.group.trim()) {
        groupSet.add(g.group.trim());
      }
    });
    return Array.from(groupSet);
  }, [goats]);

  const openReleaseModal = (kid: KidGrowthRecord) => {
    setKidToRelease(kid);
    const dam = kid.dam_tag ? goats.find(g => g.tag_number.toUpperCase() === kid.dam_tag?.toUpperCase()) : null;
    setReleaseGroup(dam?.group || 'Group A');
    setCustomReleaseGroup('');
  };

  // Wean / Update Weight Form State
  const [weanDate, setWeanDate] = useState(todayStr);
  const [weanWeight, setWeanWeight] = useState('');
  const [thirtyDayWeightInput, setThirtyDayWeightInput] = useState('');
  const [weanStatus, setWeanStatus] = useState<'Nursing' | 'Weaned' | 'Sold' | 'Retained'>('Weaned');
  const [weanNotes, setWeanNotes] = useState('');
  const [moveToHerdInWeanModal, setMoveToHerdInWeanModal] = useState<boolean>(false);

  // Unique breeds
  const availableBreeds = useMemo(() => {
    const set = new Set<string>();
    kidGrowthRecords.forEach(k => {
      if (k.breed) set.add(k.breed);
    });
    return Array.from(set);
  }, [kidGrowthRecords]);


  // Helper: calculate kid age in days
  const calculateAgeDays = (dobStr: string): number => {
    try {
      const birth = new Date(dobStr).getTime();
      const now = new Date().getTime();
      return Math.max(0, Math.floor((now - birth) / (1000 * 60 * 60 * 24)));
    } catch {
      return 0;
    }
  };

  // Helper: get ADG rating badge
  const getAdgBadge = (adg?: number) => {
    if (!adg || adg <= 0) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400">
          Calculating...
        </span>
      );
    }
    if (adg >= 180) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800 flex items-center gap-1">
          <TrendingUp className="w-3 h-3" />
          <span>{adg} g/day (High Gain)</span>
        </span>
      );
    }
    if (adg >= 140) {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-300/60 dark:border-sky-800 flex items-center gap-1">
          <CheckCircle2 className="w-3 h-3" />
          <span>{adg} g/day (Optimal)</span>
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800 flex items-center gap-1">
        <AlertCircle className="w-3 h-3" />
        <span>{adg} g/day (Needs Creep Feed)</span>
      </span>
    );
  };

  // Filtered kids
  const filteredKids = useMemo(() => {
    return kidGrowthRecords.filter(kid => {
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        kid.kid_tag.toLowerCase().includes(q) ||
        (kid.kid_name && kid.kid_name.toLowerCase().includes(q)) ||
        (kid.dam_tag && kid.dam_tag.toLowerCase().includes(q)) ||
        (kid.sire_tag && kid.sire_tag.toLowerCase().includes(q)) ||
        kid.breed.toLowerCase().includes(q);

      const matchStatus = statusFilter === 'all' || kid.status === statusFilter;
      const matchBreed = breedFilter === 'all' || kid.breed === breedFilter;

      return matchSearch && matchStatus && matchBreed;
    });
  }, [kidGrowthRecords, searchQuery, statusFilter, breedFilter]);

  // Sorted and Filtered kids
  const sortedKids = useMemo(() => {
    return [...filteredKids].sort((a, b) => {
      let comp = 0;
      if (sortField === 'tag') comp = a.kid_tag.localeCompare(b.kid_tag, undefined, { numeric: true });
      else if (sortField === 'breed') comp = a.breed.localeCompare(b.breed);
      else if (sortField === 'dob') comp = a.dob.localeCompare(b.dob);
      else if (sortField === 'birth_weight') comp = (a.birth_weight_kg || 0) - (b.birth_weight_kg || 0);
      else if (sortField === 'status') comp = (a.status || '').localeCompare(b.status || '');
      else if (sortField === 'adg') comp = (a.adg_grams_per_day || 0) - (b.adg_grams_per_day || 0);
      return sortOrder === 'asc' ? comp : -comp;
    });
  }, [filteredKids, sortField, sortOrder]);

  // Pagination for large kid rosters
  const [pageSize, setPageSize] = useState<number | 'all'>(25);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(sortedKids.length / pageSize));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [totalPages, currentPage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [kidGrowthRecords.length, searchQuery, statusFilter, breedFilter, sortField, sortOrder]);

  const paginatedKids = useMemo(() => {
    if (pageSize === 'all') return sortedKids;
    const start = (currentPage - 1) * pageSize;
    return sortedKids.slice(start, start + pageSize);
  }, [sortedKids, currentPage, pageSize]);

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortOrder(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Aggregate stats
  const totalKids = kidGrowthRecords.length;
  const nursingKids = kidGrowthRecords.filter(k => k.status === 'Nursing').length;
  const weanedKids = kidGrowthRecords.filter(k => k.status === 'Weaned').length;

  const validAdgList = kidGrowthRecords
    .filter(k => k.adg_grams_per_day && k.adg_grams_per_day > 0)
    .map(k => k.adg_grams_per_day!);
  const averageAdg =
    validAdgList.length > 0
      ? Math.round(validAdgList.reduce((acc, curr) => acc + curr, 0) / validAdgList.length)
      : 0;

  const onTargetWeaned = kidGrowthRecords.filter(
    k => k.status === 'Weaned' && k.weaning_weight_kg && k.target_weaning_weight_kg && k.weaning_weight_kg >= k.target_weaning_weight_kg
  ).length;
  const onTargetRate = weanedKids > 0 ? Math.round((onTargetWeaned / weanedKids) * 100) : 0;

  // Open Log Weight / Wean Modal
  const openWeanModal = (kid: KidGrowthRecord) => {
    setSelectedKid(kid);
    setWeanDate(kid.weaning_date || todayStr);
    setWeanWeight(kid.weaning_weight_kg ? kid.weaning_weight_kg.toString() : '');
    setThirtyDayWeightInput(kid.thirty_day_weight_kg ? kid.thirty_day_weight_kg.toString() : '');
    setWeanStatus(kid.status || 'Weaned');
    setWeanNotes(kid.notes || '');
    setMoveToHerdInWeanModal(kid.status === 'Retained');
    const dam = kid.dam_tag ? goats.find(g => g.tag_number.toUpperCase() === kid.dam_tag?.toUpperCase()) : null;
    setWeanTargetGroup(dam?.group || 'Group A');
    setShowWeanModal(true);
  };

  // Save Weight / Weaning changes
  const handleSaveWeanModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedKid) return;

    const updates: Partial<KidGrowthRecord> = {
      status: weanStatus,
      notes: weanNotes.trim() || selectedKid.notes,
    };

    if (thirtyDayWeightInput) {
      updates.thirty_day_weight_kg = parseFloat(thirtyDayWeightInput);
    }

    if (weanWeight) {
      updates.weaning_weight_kg = parseFloat(weanWeight);
      updates.weaning_date = weanDate;
    }

    await runWithLoading(
      async () => {
        // Move from nursery/weaning to adult herd if requested or status set to Retained
        if (weanStatus === 'Retained' || moveToHerdInWeanModal) {
          const cleanTag = selectedKid.kid_tag.toUpperCase();
          const targetGroup = weanTargetGroup || 'Group A';
          const existing = goats.find(g => g.tag_number.toUpperCase() === cleanTag);
          if (!existing) {
            await addGoat({
              tag_number: cleanTag,
              name: selectedKid.kid_name || undefined,
              breed: selectedKid.breed || 'Boer',
              gender: selectedKid.gender,
              dob: selectedKid.dob,
              weight_kg: Number(updates.weaning_weight_kg || selectedKid.weaning_weight_kg || selectedKid.thirty_day_weight_kg || selectedKid.birth_weight_kg || 15),
              status: 'Active',
              group: targetGroup,
              dam_tag: selectedKid.dam_tag || undefined,
              sire_tag: selectedKid.sire_tag || undefined,
            });
          }
          // When kid is moved to adult herd, delete from kids nursery records
          await deleteKidGrowthRecord(selectedKid.id);
          await logActivity(
            `Released kid #${cleanTag} from nursery to adult herd into ${targetGroup}`,
            'Breeding'
          );
          showToast(`Kid #${selectedKid.kid_tag} released to ${targetGroup} in adult herd and cleared from nursery.`, 'success');
          setShowWeanModal(false);
          setSelectedKid(null);
          return;
        } else {
          showToast(`Weaning updated for ${selectedKid.kid_tag}.`, 'success');
        }

        await updateKidGrowthRecord(selectedKid.id, updates);
        setShowWeanModal(false);
        setSelectedKid(null);
      },
      `Updating weaning record for ${selectedKid.kid_tag}...`,
      'Saving young livestock growth milestones'
    );
  };

  // Graduate / Release kid into main adult herd with target group selection
  const handleGraduateKidToAdult = async (kid: KidGrowthRecord, targetGroup: string = 'Group A') => {
    await runWithLoading(
      async () => {
        const cleanTag = kid.kid_tag.toUpperCase();
        const existing = goats.find(g => g.tag_number.toUpperCase() === cleanTag);
        if (existing) {
          // If already in adult herd, remove from nursery to prevent duplicates
          await deleteKidGrowthRecord(kid.id);
          showToast(`${kid.kid_tag} is already in the adult herd. Removed from nursery records.`, 'info');
          return;
        }

        await addGoat({
          tag_number: cleanTag,
          name: kid.kid_name || undefined,
          breed: kid.breed || 'Boer',
          gender: kid.gender,
          dob: kid.dob,
          weight_kg: Number(kid.weaning_weight_kg || kid.thirty_day_weight_kg || kid.birth_weight_kg || 15),
          status: 'Active',
          group: targetGroup,
          dam_tag: kid.dam_tag || undefined,
          sire_tag: kid.sire_tag || undefined,
        });

        // Delete from nursery records so it's not duplicated
        await deleteKidGrowthRecord(kid.id);

        await logActivity(
          `Released kid #${cleanTag} from nursery to adult herd into ${targetGroup}`,
          'Breeding'
        );

        showToast(`Kid #${kid.kid_tag} released to ${targetGroup} in adult herd and graduated from nursery.`, 'success');
      },
      `Releasing kid ${kid.kid_tag} to ${targetGroup}...`,
      'Promoting young livestock to primary adult registry'
    );
  };


  return (
    <div className="space-y-6">
      {/* Top Header & Quick Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-800 flex items-center justify-center text-amber-700 dark:text-amber-400">
              <PawPrint className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-medium text-stone-900 dark:text-white">
                Kid Growth & Weaning Tracker
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Track birth weights, 30-day milestones, weaning progress, and Average Daily Gain (ADG). Enrolled directly from breeding kiddings.
              </p>
            </div>
          </div>
        </div>

        {/* Add Kids Button on Kids Registry */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            id="btn-add-kid-nursery"
            onClick={() => setShowAddKidModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer shrink-0"
            title="Add new kid to nursery records"
          >
            <Baby className="w-4 h-4" />
            <span>Add Kids</span>
          </button>
        </div>
      </div>

      {/* Analytics Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
            Total Kids Tracked
          </div>
          <div className="text-2xl font-black text-stone-900 dark:text-white mt-1">
            {totalKids}
          </div>
          <div className="text-[11px] text-stone-400 mt-0.5">Herd Nursery Roster</div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
            Active Nursing
          </div>
          <div className="text-2xl font-black text-amber-700 dark:text-amber-400 mt-1">
            {nursingKids}
          </div>
          <div className="text-[11px] text-amber-600/80 dark:text-amber-400/70 mt-0.5">Under Dam or Bottle</div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
            Successfully Weaned
          </div>
          <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1">
            {weanedKids}
          </div>
          <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400/70 mt-0.5">On Solid Forage / Creep</div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">
            Avg Daily Gain (ADG)
          </div>
          <div className="text-2xl font-black text-sky-700 dark:text-sky-400 mt-1 flex items-baseline gap-1">
            <span>{averageAdg || '--'}</span>
            <span className="text-xs font-bold text-sky-600">g/day</span>
          </div>
          <div className="text-[11px] text-sky-600/80 dark:text-sky-400/70 mt-0.5">Herd-Wide Growth Rate</div>
        </div>

        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs col-span-2 lg:col-span-1">
          <div className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
            Target Wean Rate
          </div>
          <div className="text-2xl font-black text-indigo-700 dark:text-indigo-400 mt-1 flex items-baseline gap-1">
            <span>{onTargetRate}%</span>
          </div>
          <div className="text-[11px] text-indigo-600/80 dark:text-indigo-400/70 mt-0.5">Hit Target Weight</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-4 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search kid tag, dam, sire, breed..."
            className="w-full pl-9 pr-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-white placeholder-stone-400 focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <div className="flex items-center gap-1 bg-stone-100 dark:bg-stone-800 p-1 rounded-xl shrink-0">
            {(['all', 'Nursing', 'Weaned', 'Sold', 'Retained'] as const).map(tab => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  statusFilter === tab
                    ? 'bg-white dark:bg-stone-700 text-stone-900 dark:text-white shadow-xs'
                    : 'text-stone-500 dark:text-stone-400 hover:text-stone-900'
                }`}
              >
                {tab === 'all' ? 'All Kids' : tab}
              </button>
            ))}
          </div>

          {availableBreeds.length > 0 && (
            <select
              value={breedFilter}
              onChange={e => setBreedFilter(e.target.value)}
              className="px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-bold text-stone-700 dark:text-stone-300 shrink-0"
            >
              <option value="all">All Breeds</option>
              {availableBreeds.map(b => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Kid Growth Records Table / Cards */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl overflow-hidden shadow-xs">
        {filteredKids.length === 0 ? (
          <div className="text-center py-16 px-4 space-y-3">
            <PawPrint className="w-12 h-12 text-stone-300 dark:text-stone-600 mx-auto" />
            <h4 className="text-base font-medium text-stone-700 dark:text-stone-300">
              No kid records found
            </h4>
            <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto leading-relaxed">
              {searchQuery || statusFilter !== 'all'
                ? 'Try adjusting your search terms or filters.'
                : 'New kids are added and registered directly from Breeding Management when a kidding delivery is logged.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs record-table-grid">
              <thead>
                <tr className="border-b border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800/40 text-[11px] font-bold text-stone-600 dark:text-stone-300 uppercase tracking-wider">
                  <th
                    onClick={() => toggleSort('tag')}
                    className="py-3.5 px-4 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Kid Identifier</span>
                      <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                    </div>
                  </th>
                  <th
                    onClick={() => toggleSort('breed')}
                    className="py-3.5 px-4 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Breed & Gender</span>
                      <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                    </div>
                  </th>
                  <th
                    onClick={() => toggleSort('dob')}
                    className="py-3.5 px-4 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Age / DOB</span>
                      <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4">Pedigree (Dam / Sire)</th>
                  <th
                    onClick={() => toggleSort('birth_weight')}
                    className="py-3.5 px-4 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Birth Wt ({weightUnit})</span>
                      <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4">30-Day Wt</th>
                  <th
                    onClick={() => toggleSort('status')}
                    className="py-3.5 px-4 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Weaning Status</span>
                      <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                    </div>
                  </th>
                  <th
                    onClick={() => toggleSort('adg')}
                    className="py-3.5 px-4 cursor-pointer hover:text-stone-900 dark:hover:text-white transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Daily Gain (ADG)</span>
                      <span className="text-stone-400 font-mono text-[10px]">⇅</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-stone-900">
                {paginatedKids.map(kid => {
                  const ageDays = calculateAgeDays(kid.dob);
                  const ageWeeks = (ageDays / 7).toFixed(1);

                  return (
                    <tr
                      key={kid.id}
                      className="hover:bg-stone-50/50 dark:hover:bg-stone-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="font-mono font-black text-sm text-stone-900 dark:text-white">
                            {kid.kid_tag}
                          </div>
                          {kid.kid_name && (
                            <span className="text-xs text-stone-500 dark:text-stone-400">
                              ({kid.kid_name})
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-800 dark:text-stone-200">
                          {kid.breed}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1">
                          <span>{kid.gender === 'Male' ? '♂ Buck Kid' : '♀ Doe Kid'}</span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-800 dark:text-stone-200">
                          {ageDays} days <span className="text-stone-400">({ageWeeks} wks)</span>
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400">
                          DOB: {kid.dob}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="text-[11px] text-stone-700 dark:text-stone-300">
                          <span className="text-stone-400">Dam:</span>{' '}
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                            {kid.dam_tag || 'N/A'}
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-700 dark:text-stone-300">
                          <span className="text-stone-400">Sire:</span>{' '}
                          <span className="font-mono font-bold text-sky-700 dark:text-sky-400">
                            {kid.sire_tag || 'N/A'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-stone-900 dark:text-white">
                          {formatWeight(kid.birth_weight_kg)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        {kid.thirty_day_weight_kg ? (
                          <span className="font-mono font-bold text-stone-800 dark:text-stone-200">
                            {formatWeight(kid.thirty_day_weight_kg)}
                          </span>
                        ) : (
                          <span className="text-stone-400 italic text-[11px]">Not logged</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                              kid.status === 'Weaned'
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300/60'
                                : kid.status === 'Nursing'
                                ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60'
                                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                            }`}
                          >
                            {kid.status}
                          </span>
                          {kid.weaning_weight_kg && (
                            <div className="text-[11px] text-stone-600 dark:text-stone-400 font-mono">
                              Weaned: {kid.weaning_weight_kg} kg{' '}
                              {kid.target_weaning_weight_kg && (
                                <span className="text-stone-400">
                                  (Target: {kid.target_weaning_weight_kg}kg)
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {getAdgBadge(kid.adg_grams_per_day)}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            id={`btn-trajectory-kid-${kid.id}`}
                            onClick={() => setSelectedTrajectoryKid(kid)}
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-colors flex items-center gap-1"
                            title="View ADG Growth Trajectory & Target Curve"
                          >
                            <TrendingUp className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Trajectory</span>
                          </button>
                          <button
                            type="button"
                            id={`btn-pedigree-kid-${kid.id}`}
                            onClick={() => setSelectedPedigreeKid(kid)}
                            className="p-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 dark:bg-sky-950/60 dark:hover:bg-sky-900 text-sky-700 dark:text-sky-300 text-xs font-bold transition-colors flex items-center gap-1"
                            title="View Pedigree Family Tree"
                          >
                            <GitFork className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Lineage</span>
                          </button>
                          <button
                            type="button"
                            id={`btn-wean-kid-${kid.id}`}
                            onClick={() => openWeanModal(kid)}
                            className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-emerald-100 dark:bg-stone-800 dark:hover:bg-emerald-950 text-stone-700 dark:text-stone-300 hover:text-emerald-700 dark:hover:text-emerald-400 text-xs font-bold transition-colors"
                            title="Log 30-Day or Weaning Weight"
                          >
                            Log Weight
                          </button>
                          {kid.status !== 'Sold' && (
                            <button
                              type="button"
                              id={`btn-graduate-kid-${kid.id}`}
                              onClick={() => openReleaseModal(kid)}
                              className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors flex items-center gap-1 shadow-2xs"
                              title="Release Kid to Main Adult Goat Registry"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span className="hidden md:inline">Release to Herd</span>
                            </button>
                          )}
                          {isOwner && (
                            <button
                              type="button"
                              id={`btn-delete-kid-${kid.id}`}
                              onClick={() => {
                                confirmDelete({
                                  title: 'Delete Record?',
                                  itemName: `Kid: #${kid.kid_tag}${kid.kid_name ? ` (${kid.kid_name})` : ''}`,
                                  message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                  confirmText: 'Delete',
                                  cancelText: 'Cancel',
                                  onConfirm: async () => {
                                    try {
                                      await runWithLoading(
                                        () => deleteKidGrowthRecord(kid.id),
                                        `Deleting kid record ${kid.kid_tag}...`,
                                        'Removing young stock from nursery registry'
                                      );
                                      showToast(`Kid record ${kid.kid_tag} deleted.`, 'info');
                                    } catch (err: any) {
                                      showToast(err?.message || 'Failed to delete kid record', 'error');
                                    }
                                  },
                                });
                              }}
                              className="p-1 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Delete Record"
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
        )}
      </div>

      {/* Pagination Controls */}
      {sortedKids.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalRecords={sortedKids.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[10, 25, 50, 100, 'all']}
          itemName="kids"
          className="mt-4"
        />
      )}

      {/* Modal: Log Weight / Wean */}
      {showWeanModal && selectedKid && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-stone-900 dark:text-white">
                  Log Weights for {selectedKid.kid_tag}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowWeanModal(false)}
                className="text-stone-400 hover:text-stone-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="p-3 bg-stone-50 dark:bg-stone-800/60 rounded-2xl text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-stone-500">Birth Weight:</span>
                <span className="font-bold font-mono">{selectedKid.birth_weight_kg} kg</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Target Weaning Weight:</span>
                <span className="font-bold font-mono text-emerald-600">
                  {selectedKid.target_weaning_weight_kg || 15.0} kg
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveWeanModal} className="space-y-3.5 text-xs font-medium">
              <div>
                <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                  30-Day Milestone Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={thirtyDayWeightInput}
                  onChange={e => setThirtyDayWeightInput(e.target.value)}
                  placeholder="e.g. 8.5"
                  className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl font-mono text-stone-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                    Weaning Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={weanWeight}
                    onChange={e => setWeanWeight(e.target.value)}
                    placeholder="e.g. 15.4"
                    className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl font-mono text-stone-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                    Weaning Date
                  </label>
                  <input
                    type="date"
                    value={weanDate}
                    onChange={e => setWeanDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                  Current Status
                </label>
                <select
                  value={weanStatus}
                  onChange={e => {
                    const val = e.target.value as any;
                    setWeanStatus(val);
                    if (val === 'Retained') setMoveToHerdInWeanModal(true);
                  }}
                  className="w-full px-3.5 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white font-bold"
                >
                  <option value="Nursing">Nursing (Still on dam / bottle)</option>
                  <option value="Weaned">Weaned (Solid forage / pasture)</option>
                  <option value="Retained">Retained for Breeding Herd</option>
                  <option value="Sold">Sold / Marketed</option>
                </select>
              </div>

              <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700/80 space-y-2.5">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    id="checkbox-move-to-adult-herd"
                    checked={moveToHerdInWeanModal || weanStatus === 'Retained'}
                    onChange={e => setMoveToHerdInWeanModal(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4 cursor-pointer"
                  />
                  <div>
                    <span className="text-xs text-stone-800 dark:text-stone-200 font-bold block">
                      Release kid from nursery to adult herd
                    </span>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400 block">
                      Enrolls kid into the adult herd registry and increases farm headcount.
                    </span>
                  </div>
                </label>

                {(moveToHerdInWeanModal || weanStatus === 'Retained') && (
                  <div className="pt-2 border-t border-stone-200 dark:border-stone-700/60 space-y-1 animate-in fade-in">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      Target Herd Group for Released Kid *
                    </label>
                    <select
                      value={weanTargetGroup}
                      onChange={e => setWeanTargetGroup(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 text-stone-900 dark:text-stone-100 font-semibold focus:ring-2 focus:ring-emerald-500"
                    >
                      {availableFarmGroups.map(grp => (
                        <option key={grp} value={grp}>{grp}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-stone-700 dark:text-stone-300 font-bold mb-1">
                  Notes
                </label>
                <textarea
                  rows={2}
                  value={weanNotes}
                  onChange={e => setWeanNotes(e.target.value)}
                  placeholder="Feed intake, vaccinations given at weaning..."
                  className="w-full px-3.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowWeanModal(false)}
                  className="px-4 py-2 rounded-xl border border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-xs transition-colors"
                >
                  Save Updates
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Simple Add Kid to Kids Registry Modal */}
      {showAddKidModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Baby className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900 dark:text-stone-100 text-base">Add Kid to Registry</h3>
                  <p className="text-xs text-stone-500">Record lineage, birth weight and current weight</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddKidModal(false)}
                className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewKid} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Mother Tag (Dam)
                  </label>
                  <select
                    value={kidMotherTag}
                    onChange={e => setKidMotherTag(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">Select Dam (Female)</option>
                    {availableMotherOptions.map(m => (
                      <option key={m.id} value={m.tag_number}>
                        #{m.tag_number} - {m.name} ({m.breed})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Father Tag (Sire)
                  </label>
                  <select
                    value={kidFatherTag}
                    onChange={e => setKidFatherTag(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">Select Sire (Male)</option>
                    {availableFatherOptions.map(f => (
                      <option key={f.id} value={f.tag_number}>
                        #{f.tag_number} - {f.name} ({f.breed})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Kid Tag Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. KD-102"
                    value={kidTagNumber}
                    onChange={e => setKidTagNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Date of Birth <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={kidDob}
                    onChange={e => setKidDob(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Gender <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={kidGender}
                    onChange={e => setKidGender(e.target.value as 'Male' | 'Female')}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="Female">Female (Doe Kid)</option>
                    <option value="Male">Male (Buck Kid)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Weight at Birth (kg) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="15"
                    required
                    value={kidBirthWeight}
                    onChange={e => setKidBirthWeight(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                    Current Weight (kg) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="40"
                    required
                    value={kidCurrentWeight}
                    onChange={e => setKidCurrentWeight(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setShowAddKidModal(false)}
                  className="px-4 py-2 text-xs font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  Save Kid
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Release Kid to Adult Herd Modal */}
      {kidToRelease && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900 dark:text-stone-100 text-base">Release Kid to Herd</h3>
                  <p className="text-xs text-stone-500">Choose adult herd group for graduation</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setKidToRelease(null)}
                className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 text-xs space-y-1.5">
              <div className="flex justify-between items-center">
                <span className="text-stone-500">Kid Tag:</span>
                <span className="font-bold text-stone-900 dark:text-white">#{kidToRelease.kid_tag} {kidToRelease.kid_name ? `(${kidToRelease.kid_name})` : ''}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-stone-500">Breed & Gender:</span>
                <span className="font-semibold text-stone-700 dark:text-stone-300">{kidToRelease.breed} • {kidToRelease.gender}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-stone-500">Current Weight:</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                  {kidToRelease.weaning_weight_kg || kidToRelease.thirty_day_weight_kg || kidToRelease.birth_weight_kg || 15} kg
                </span>
              </div>
              {kidToRelease.dam_tag && (
                <div className="flex justify-between items-center">
                  <span className="text-stone-500">Dam (Mother):</span>
                  <span className="font-medium text-stone-700 dark:text-stone-300">#{kidToRelease.dam_tag}</span>
                </div>
              )}
            </div>

            <form
              onSubmit={async e => {
                e.preventDefault();
                const effectiveGroup = releaseGroup === '__custom__' ? customReleaseGroup.trim() || 'Group A' : releaseGroup;
                await handleGraduateKidToAdult(kidToRelease, effectiveGroup);
                setKidToRelease(null);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
                  Select Herd Group to Release Kid Into *
                </label>
                <select
                  value={releaseGroup}
                  onChange={e => setReleaseGroup(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 font-semibold focus:ring-2 focus:ring-emerald-500"
                >
                  {availableFarmGroups.map(grp => (
                    <option key={grp} value={grp}>
                      {grp}
                    </option>
                  ))}
                  <option value="__custom__">+ Enter Custom Group Name...</option>
                </select>
              </div>

              {releaseGroup === '__custom__' && (
                <div className="animate-in fade-in">
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Custom Group Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Group F, Milking Herd, Weaner Pen"
                    value={customReleaseGroup}
                    onChange={e => setCustomReleaseGroup(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 font-medium focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setKidToRelease(null)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Release to Herd</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Kid Weight Trajectory & ADG Performance Modal */}
      <KidGrowthTrajectoryModal


        isOpen={!!selectedTrajectoryKid}
        onClose={() => setSelectedTrajectoryKid(null)}
        kid={selectedTrajectoryKid}
      />

      {/* Multi-Generational Pedigree & Inbreeding Safety Tree Modal */}
      <PedigreeTreeModal
        isOpen={!!selectedPedigreeKid}
        onClose={() => setSelectedPedigreeKid(null)}
        rootSubject={
          selectedPedigreeKid
            ? {
                tag_number: selectedPedigreeKid.kid_tag,
                name: selectedPedigreeKid.kid_name,
                breed: selectedPedigreeKid.breed,
                gender: selectedPedigreeKid.gender,
                dob: selectedPedigreeKid.dob,
                dam_tag: selectedPedigreeKid.dam_tag,
                sire_tag: selectedPedigreeKid.sire_tag,
                status: selectedPedigreeKid.status,
              }
            : null
        }
        allGoats={goats}
      />
    </div>
  );
};
