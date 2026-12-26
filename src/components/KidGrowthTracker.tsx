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
  Eye,
} from 'lucide-react';
import { PedigreeTreeModal } from './PedigreeTreeModal';
import { KidGrowthTrajectoryModal } from './KidGrowthTrajectoryModal';
import { exportBrandedSectionPDF } from '../utils/pdfExport';
import { downloadBrandedExcel } from '../utils/excelExport';
import { OwnerExportMenu } from './OwnerExportMenu';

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
    farmName,
    user,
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

  // View & Edit Kid Details Modal State
  const [viewEditKid, setViewEditKid] = useState<KidGrowthRecord | null>(null);
  const [editKidTag, setEditKidTag] = useState('');
  const [editKidName, setEditKidName] = useState('');
  const [editKidBreed, setEditKidBreed] = useState('');
  const [editKidGender, setEditKidGender] = useState<'Male' | 'Female'>('Female');
  const [editKidDob, setEditKidDob] = useState('');
  const [editKidDamTag, setEditKidDamTag] = useState('');
  const [editKidSireTag, setEditKidSireTag] = useState('');
  const [editKidBirthWeight, setEditKidBirthWeight] = useState('');
  const [editKid30DayWeight, setEditKid30DayWeight] = useState('');
  const [editKidWeanWeight, setEditKidWeanWeight] = useState('');
  const [editKidTargetWeanWeight, setEditKidTargetWeanWeight] = useState('15.0');
  const [editKidStatus, setEditKidStatus] = useState<'Nursing' | 'Weaned' | 'Sold' | 'Retained' | 'Dead'>('Nursing');
  const [editKidNotes, setEditKidNotes] = useState('');

  // Simple Add Kid to Kids Registry State
  const [showAddKidModal, setShowAddKidModal] = useState(false);
  const [kidMotherTag, setKidMotherTag] = useState('');
  const [kidFatherTag, setKidFatherTag] = useState('');
  const [kidTagNumber, setKidTagNumber] = useState('');
  const [kidDob, setKidDob] = useState(() => new Date().toISOString().split('T')[0]);
  const [kidGender, setKidGender] = useState<'Male' | 'Female'>('Female');
  const [kidBirthWeight, setKidBirthWeight] = useState<string>('');
  const [kidCurrentWeight, setKidCurrentWeight] = useState<string>('');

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
    const birthWt = kidBirthWeight.trim() ? parseFloat(kidBirthWeight) : NaN;
    if (isNaN(birthWt) || birthWt <= 0) {
      showToast('Enter a valid birth weight', 'error');
      return;
    }
    const currentWt = kidCurrentWeight.trim() && !isNaN(parseFloat(kidCurrentWeight))
      ? parseFloat(kidCurrentWeight)
      : birthWt;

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
          thirty_day_weight_kg: undefined,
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
        setKidBirthWeight('');
        setKidCurrentWeight('');
      },
      'Registering Kid...',
      `Adding #${cleanKidTag} to nursery records`
    );
  };

  const handleOpenViewEdit = (kid: KidGrowthRecord) => {
    setViewEditKid(kid);
    setEditKidTag(kid.kid_tag);
    setEditKidName(kid.kid_name || '');
    setEditKidBreed(kid.breed || 'Boer');
    setEditKidGender((kid.gender as 'Male' | 'Female') || 'Female');
    setEditKidDob(kid.dob || '');
    setEditKidDamTag(kid.dam_tag || '');
    setEditKidSireTag(kid.sire_tag || '');
    setEditKidBirthWeight(kid.birth_weight_kg !== undefined && kid.birth_weight_kg !== null ? String(kid.birth_weight_kg) : '');
    setEditKid30DayWeight(kid.thirty_day_weight_kg !== undefined && kid.thirty_day_weight_kg !== null ? String(kid.thirty_day_weight_kg) : '');
    setEditKidWeanWeight(kid.weaning_weight_kg !== undefined && kid.weaning_weight_kg !== null ? String(kid.weaning_weight_kg) : '');
    setEditKidTargetWeanWeight(kid.target_weaning_weight_kg !== undefined && kid.target_weaning_weight_kg !== null ? String(kid.target_weaning_weight_kg) : '15.0');
    setEditKidStatus(kid.status || 'Nursing');
    setEditKidNotes(kid.notes || '');
  };

  const handleSaveViewEditKid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewEditKid) return;

    const cleanTag = editKidTag.trim().replace(/^#+/, '').toUpperCase();
    if (!cleanTag) {
      showToast('Kid tag cannot be empty', 'error');
      return;
    }

    // Check uniqueness if tag changed
    if (cleanTag !== viewEditKid.kid_tag.toUpperCase()) {
      const exists = kidGrowthRecords.some(
        k => k.id !== viewEditKid.id && k.kid_tag.toUpperCase() === cleanTag
      );
      if (exists) {
        showToast(`Kid tag #${cleanTag} is already in use by another kid record.`, 'error');
        return;
      }
    }

    const birthWt = parseFloat(editKidBirthWeight) || viewEditKid.birth_weight_kg;
    const thirtyDayWt = editKid30DayWeight !== '' ? parseFloat(editKid30DayWeight) : undefined;
    const weanWt = editKidWeanWeight !== '' ? parseFloat(editKidWeanWeight) : undefined;
    const targetWeanWt = editKidTargetWeanWeight !== '' ? parseFloat(editKidTargetWeanWeight) : 15.0;

    // Recalculate ADG if possible
    let adg = viewEditKid.adg_grams_per_day;
    const dobDate = new Date(editKidDob || viewEditKid.dob).getTime();
    const now = Date.now();
    const ageDays = Math.max(1, Math.round((now - dobDate) / (1000 * 60 * 60 * 24)));

    const latestWt = weanWt || thirtyDayWt;
    if (latestWt && birthWt && latestWt > birthWt) {
      adg = Math.round(((latestWt - birthWt) / ageDays) * 1000);
    }

    const updates: Partial<KidGrowthRecord> = {
      kid_tag: cleanTag,
      kid_name: editKidName.trim() || undefined,
      breed: editKidBreed.trim() || viewEditKid.breed,
      gender: editKidGender,
      dob: editKidDob || viewEditKid.dob,
      dam_tag: editKidDamTag.trim().replace(/^#+/, '').toUpperCase() || undefined,
      sire_tag: editKidSireTag.trim().replace(/^#+/, '').toUpperCase() || undefined,
      birth_weight_kg: birthWt,
      thirty_day_weight_kg: thirtyDayWt,
      weaning_weight_kg: weanWt,
      target_weaning_weight_kg: targetWeanWt,
      adg_grams_per_day: adg,
      status: editKidStatus,
      notes: editKidNotes.trim() || undefined,
    };

    try {
      await runWithLoading(
        async () => {
          await updateKidGrowthRecord(viewEditKid.id, updates);

          // If an adult goat with old tag exists in goats, sync updates to prevent mismatch
          const matchingGoat = goats.find(g => g.tag_number.toUpperCase() === viewEditKid.kid_tag.toUpperCase());
          if (matchingGoat) {
            await updateGoat(matchingGoat.id, {
              tag_number: cleanTag,
              name: editKidName.trim() || matchingGoat.name,
              breed: editKidBreed.trim() || matchingGoat.breed,
              gender: editKidGender,
              weight_kg: weanWt || thirtyDayWt || birthWt || matchingGoat.weight_kg,
              dob: editKidDob || matchingGoat.dob,
              dam_tag: editKidDamTag.trim().replace(/^#+/, '').toUpperCase() || matchingGoat.dam_tag,
              sire_tag: editKidSireTag.trim().replace(/^#+/, '').toUpperCase() || matchingGoat.sire_tag,
            });
          }

          await logActivity(
            `Updated details for kid #${cleanTag} (${editKidBreed})`,
            'Breeding'
          );
        },
        `Updating kid #${cleanTag}...`,
        'Saving updated kid details'
      );

      showToast(`Kid #${cleanTag} updated successfully!`, 'success');
      setViewEditKid(null);
    } catch (err: any) {
      showToast(err?.message || 'Failed to update kid details', 'error');
    }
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
  const [weanStatus, setWeanStatus] = useState<'Nursing' | 'Weaned' | 'Sold' | 'Retained' | 'Dead'>('Weaned');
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

  // Helper: format kid age in years and months
  const formatKidAgeYearsMonths = (dobStr: string): string => {
    try {
      const birth = new Date(dobStr);
      if (isNaN(birth.getTime())) return '--';
      const now = new Date();
      let years = now.getFullYear() - birth.getFullYear();
      let months = now.getMonth() - birth.getMonth();
      if (now.getDate() < birth.getDate()) {
        months--;
      }
      if (months < 0) {
        years--;
        months += 12;
      }
      if (years < 0) {
        years = 0;
        months = 0;
      }
      return `${years} ${years === 1 ? 'yr' : 'yrs'} ${months} ${months === 1 ? 'mo' : 'mos'}`;
    } catch {
      return '--';
    }
  };

  // Helper: get ADG rating badge
  const getAdgBadge = (adg?: number) => {
    if (!adg || adg <= 0) {
      return (
        <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400">
          Calculating...
        </span>
      );
    }
    if (adg >= 180) {
      return (
        <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-white dark:border-stone-800 flex items-center gap-1">
          <TrendingUp className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
          <span>{adg} g/day (High Gain)</span>
        </span>
      );
    }
    if (adg >= 140) {
      return (
        <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold bg-sky-100 dark:bg-sky-950/70 text-sky-800 dark:text-sky-300 border border-sky-300/60 dark:border-sky-800 flex items-center gap-1">
          <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
          <span>{adg} g/day (Optimal)</span>
        </span>
      );
    }
    return (
      <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800 flex items-center gap-1">
        <AlertCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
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
            const gradWt = updates.weaning_weight_kg || selectedKid.weaning_weight_kg || selectedKid.thirty_day_weight_kg || selectedKid.birth_weight_kg;
            await addGoat({
              tag_number: cleanTag,
              name: selectedKid.kid_name || undefined,
              breed: selectedKid.breed || '',
              gender: selectedKid.gender,
              dob: selectedKid.dob,
              weight_kg: gradWt && Number(gradWt) > 0 ? Number(gradWt) : undefined,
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

        const gradWt = kid.weaning_weight_kg || kid.thirty_day_weight_kg || kid.birth_weight_kg;
        await addGoat({
          tag_number: cleanTag,
          name: kid.kid_name || undefined,
          breed: kid.breed || '',
          gender: kid.gender,
          dob: kid.dob,
          weight_kg: gradWt && Number(gradWt) > 0 ? Number(gradWt) : undefined,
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl p-6 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 border border-white dark:border-stone-800 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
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

        {/* Add Kids & Owner Export Buttons on Kids Registry */}
        <div className="flex items-center gap-2 flex-wrap">
          {isOwner && (
            <OwnerExportMenu
              onExportPDF={async () => {
                const list = sortedKids;
                if (list.length === 0) {
                  showToast('No kid nursery records match current filters.', 'info');
                  return;
                }
                const ok = await exportBrandedSectionPDF({
                  title: 'KIDS NURSERY & GROWTH REGISTRY',
                  subtitle: `${list.length} kid(s) tracked`,
                  farmName: user?.farm_name || farmName || 'Lula Farm',
                  userEmail: user?.email || 'farmlula7@gmail.com',
                  farmLocation: user?.location || 'Sidindi, Kenya',
                  farmLogo: user?.logo_url,
                  filename: 'kids_nursery_growth',
                  kpis: [
                    { label: 'Total Tracked', value: String(totalKids) },
                    { label: 'Active Nursing', value: String(nursingKids) },
                    { label: 'Weaned', value: String(weanedKids) },
                    { label: 'Filtered Export', value: String(list.length) },
                  ],
                  sections: [
                    {
                      headers: ['NO', 'KID TAG', 'NAME', 'SEX', 'BREED', 'DOB / AGE', 'DAM / SIRE', 'BIRTH WT', '30D WT', 'WEAN WT', 'ADG (G/D)', 'STATUS'],
                      rows: list.map((k, i) => [
                        i + 1,
                        k.kid_tag?.replace(/^#+/, '') || '—',
                        k.kid_name || '—',
                        k.gender || '—',
                        k.breed || '—',
                        k.dob ? `${k.dob} (${formatKidAgeYearsMonths(k.dob)})` : '—',
                        `${k.dam_tag || '—'} × ${k.sire_tag || '—'}`,
                        k.birth_weight_kg ? `${k.birth_weight_kg} kg` : '—',
                        k.thirty_day_weight_kg ? `${k.thirty_day_weight_kg} kg` : '—',
                        k.weaning_weight_kg ? `${k.weaning_weight_kg} kg` : '—',
                        k.adg_grams_per_day ? `${k.adg_grams_per_day}` : '—',
                        k.status || 'Nursing',
                      ]),
                      statusColumnIndexes: [11],
                      rightAlignColumnIndexes: [7, 8, 9, 10],
                    },
                  ],
                });
                if (ok) showToast(`Exported ${list.length} kid records to PDF.`, 'success');
              }}
              onExportExcel={async () => {
                const list = sortedKids;
                if (list.length === 0) {
                  showToast('No kid nursery records match current filters.', 'info');
                  return;
                }
                const ok = await downloadBrandedExcel({
                  farmName: user?.farm_name || farmName || 'Lula Farm',
                  filename: 'kids_nursery_growth',
                  sheets: [
                    {
                      sheetName: 'Kids Nursery',
                      title: 'Kids Nursery & Growth Registry',
                      subtitle: `Status: ${statusFilter} | Breed: ${breedFilter} | Kids: ${list.length}`,
                      columns: [
                        { header: 'No', width: 7, align: 'center' },
                        { header: 'Kid Tag', width: 14, align: 'left', bold: true },
                        { header: 'Name', width: 16, align: 'left' },
                        { header: 'Gender', width: 10, align: 'left' },
                        { header: 'Breed', width: 14, align: 'left' },
                        { header: 'DOB', width: 13, align: 'center' },
                        { header: 'Dam Tag', width: 13, align: 'left' },
                        { header: 'Sire Tag', width: 13, align: 'left' },
                        { header: `Birth Wt (${weightUnit})`, width: 14, align: 'right' },
                        { header: `30-Day Wt (${weightUnit})`, width: 14, align: 'right' },
                        { header: `Wean Wt (${weightUnit})`, width: 14, align: 'right' },
                        { header: 'ADG (g/day)', width: 14, align: 'right' },
                        { header: 'Status', width: 14, align: 'center', statusStyled: true },
                        { header: 'Notes', width: 26, align: 'left' },
                      ],
                      rows: list.map((k, i) => [
                        i + 1,
                        k.kid_tag?.replace(/^#+/, '') || '—',
                        k.kid_name || '—',
                        k.gender || '—',
                        k.breed || '—',
                        k.dob || '—',
                        k.dam_tag || '—',
                        k.sire_tag || '—',
                        k.birth_weight_kg ? Number(k.birth_weight_kg) : '—',
                        k.thirty_day_weight_kg ? Number(k.thirty_day_weight_kg) : '—',
                        k.weaning_weight_kg ? Number(k.weaning_weight_kg) : '—',
                        k.adg_grams_per_day ? Number(k.adg_grams_per_day) : '—',
                        k.status || 'Nursing',
                        k.notes || '—',
                      ]),
                    },
                  ],
                });
                if (ok) showToast(`Exported ${list.length} kid records to Excel (.xlsx).`, 'success');
              }}
            />
          )}
          <button
            type="button"
            id="btn-add-kid-nursery"
            onClick={() => setShowAddKidModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-2xs cursor-pointer shrink-0"
            title="Add new kid to nursery records"
          >
            <Baby className="w-4 h-4" />
            <span>Add Kids</span>
          </button>
        </div>
      </div>

      {/* Analytics Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
            Total Kids Tracked
          </div>
          <div className="text-2xl font-black text-stone-900 dark:text-white mt-1">
            {totalKids}
          </div>
          <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">Herd Nursery Roster</div>
        </div>

        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
            Active Nursing
          </div>
          <div className="text-2xl font-black text-amber-700 dark:text-amber-400 mt-1">
            {nursingKids}
          </div>
          <div className="text-[11px] text-amber-600/80 dark:text-amber-400/70 mt-0.5">Under Dam or Bottle</div>
        </div>

        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 shadow-xs">
          <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
            Successfully Weaned
          </div>
          <div className="text-2xl font-black text-emerald-700 dark:text-emerald-400 mt-1">
            {weanedKids}
          </div>
          <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400/70 mt-0.5">On Solid Forage / Creep</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-emerald-600/70 dark:text-emerald-400/70 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search kid tag, dam, sire, breed..."
              className="w-full h-9 pl-9 pr-3 bg-emerald-50/30 dark:bg-emerald-950/30 border border-stone-300 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-white placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <div className="flex items-center gap-1 bg-emerald-50/70 dark:bg-emerald-950/40 border border-white dark:border-stone-800 p-1 rounded-xl shrink-0">
            {(['all', 'Nursing', 'Weaned', 'Sold', 'Retained'] as const).map(tab => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  statusFilter === tab
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-stone-600 dark:text-stone-300 hover:text-emerald-800 dark:hover:text-emerald-200'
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
              className="px-3 py-2 bg-emerald-50/30 dark:bg-emerald-950/30 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold text-stone-700 dark:text-stone-300 focus:outline-none focus:ring-2 focus:ring-stone-400 shrink-0"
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
      <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl overflow-hidden shadow-xs">
        {filteredKids.length === 0 ? (
          <div className="text-center py-16 px-4 space-y-3">
            <PawPrint className="w-12 h-12 text-emerald-300 dark:text-emerald-700 mx-auto" />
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
          <>
            {/* Mobile View (< 768px): Herd-Record Responsive Cards */}
            <div className="md:hidden divide-y divide-white dark:divide-stone-800 p-3 space-y-2.5">
              {paginatedKids.map((kid, idx) => (
                <div
                  key={`mobile-kid-${kid.id || idx}`}
                  className="p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono font-black text-sm text-stone-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                        <span>{kid.kid_tag}</span>
                        {kid.kid_name && (
                          <span className="font-sans text-xs font-semibold text-stone-600 dark:text-stone-300">
                            ({kid.kid_name})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                        {kid.breed} • {kid.gender === 'Male' ? '♂ Buck Kid' : '♀ Doe Kid'} • {formatKidAgeYearsMonths(kid.dob)}
                      </div>
                    </div>
                    <span
                      className={`inline-block px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold shrink-0 ${
                        kid.status === 'Weaned'
                          ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-white'
                          : kid.status === 'Nursing'
                          ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60'
                          : kid.status === 'Retained'
                          ? 'bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 border border-white'
                          : kid.status === 'Dead'
                          ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300/60'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      {kid.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-stone-100 dark:border-stone-800">
                    <div>
                      <span className="text-[10px] uppercase text-stone-400 block">Weight</span>
                      <span className="font-mono font-bold text-stone-900 dark:text-white">
                        {formatWeight(kid.weaning_weight_kg || kid.thirty_day_weight_kg || kid.birth_weight_kg)}
                      </span>
                      <span className="text-[11px] text-stone-500 block">
                        Birth: {formatWeight(kid.birth_weight_kg)}
                        {kid.adg_grams_per_day && kid.adg_grams_per_day > 0 ? ` • ${kid.adg_grams_per_day}g/d` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-stone-400 block">Pedigree</span>
                      <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400 block">
                        Dam: {kid.dam_tag ? `#${kid.dam_tag}` : 'N/A'}
                      </span>
                      <span className="font-mono text-[11px] text-sky-700 dark:text-sky-400 block">
                        Sire: {kid.sire_tag ? `#${kid.sire_tag}` : 'N/A'}
                      </span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleOpenViewEdit(kid)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 rounded-xl text-xs font-bold border border-stone-200 dark:border-stone-700 cursor-pointer transition-all"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop & Tablet Table View (Sticky #0F6E56 Header) */}
            <div className="hidden md:block overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
              <table className="w-full text-left text-xs record-table-grid">
                <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white">
                  <tr className="bg-[#0F6E56] text-[11px] font-bold text-white uppercase tracking-wider">
                  <th
                    onClick={() => toggleSort('tag')}
                    className="py-3.5 px-4 cursor-pointer hover:bg-[#0B5643] text-white font-bold transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>ID</span>
                      <span className="text-white font-mono text-[10px]">⇅</span>
                    </div>
                  </th>
                  <th
                    onClick={() => toggleSort('dob')}
                    className="py-3.5 px-4 cursor-pointer hover:bg-[#0B5643] text-white font-bold transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Age</span>
                      <span className="text-white font-mono text-[10px]">⇅</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4 text-white font-bold">Pedegree</th>
                  <th
                    onClick={() => toggleSort('birth_weight')}
                    className="py-3.5 px-4 cursor-pointer hover:bg-[#0B5643] text-white font-bold transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Weight</span>
                      <span className="text-white font-mono text-[10px]">⇅</span>
                    </div>
                  </th>
                  <th
                    onClick={() => toggleSort('status')}
                    className="py-3.5 px-4 cursor-pointer hover:bg-[#0B5643] text-white font-bold transition-colors"
                  >
                    <div className="flex items-center gap-1">
                      <span>Status</span>
                      <span className="text-white font-mono text-[10px]">⇅</span>
                    </div>
                  </th>
                  <th className="py-3.5 px-4 text-center text-white font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-[#131F1A]">
                {paginatedKids.map((kid, idx) => {
                  return (
                    <tr
                      key={kid.id}
                      className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40 transition-colors`}
                    >
                      {/* 1. ID */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-black text-xs text-stone-900 dark:text-white bg-stone-100 dark:bg-stone-800 px-2 py-0.5 rounded-md border border-stone-200 dark:border-stone-700">
                              {kid.kid_tag}
                            </span>
                            {kid.kid_name && (
                              <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                                {kid.kid_name}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                            <span className="font-semibold text-stone-700 dark:text-stone-300">{kid.breed}</span>
                            <span>•</span>
                            <span>{kid.gender === 'Male' ? '♂ Buck Kid' : '♀ Doe Kid'}</span>
                          </div>
                        </div>
                      </td>

                      {/* 2. Age */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-800 dark:text-stone-200 text-xs">
                          {formatKidAgeYearsMonths(kid.dob)}
                        </div>
                      </td>

                      {/* 3. Pedegree */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1 text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="text-stone-400 text-[11px] w-9">Dam:</span>
                            {kid.dam_tag ? (
                              <span className="font-mono font-bold text-black dark:text-white bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded text-[11px]">
                                #{kid.dam_tag}
                              </span>
                            ) : (
                              <span className="text-stone-400 italic text-[11px]">N/A</span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-stone-400 text-[11px] w-9">Sire:</span>
                            {kid.sire_tag ? (
                              <span className="font-mono font-bold text-sky-700 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60 px-1.5 py-0.5 rounded text-[11px]">
                                #{kid.sire_tag}
                              </span>
                            ) : (
                              <span className="text-stone-400 italic text-[11px]">N/A</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 4. Weight */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono font-black text-sm text-stone-900 dark:text-white">
                          {formatWeight(kid.weaning_weight_kg || kid.thirty_day_weight_kg || kid.birth_weight_kg)}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                          Birth: <span className="font-mono font-semibold">{formatWeight(kid.birth_weight_kg)}</span>
                          {kid.adg_grams_per_day && kid.adg_grams_per_day > 0 ? (
                            <span className="ml-1 text-black dark:text-white font-semibold">
                              • {kid.adg_grams_per_day}g/d
                            </span>
                          ) : null}
                        </div>
                      </td>

                      {/* 5. Status */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <span
                            className={`inline-block px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-extrabold ${
                              kid.status === 'Weaned'
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-black dark:text-white border border-white'
                                : kid.status === 'Nursing'
                                ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/60'
                                : kid.status === 'Retained'
                                ? 'bg-teal-100 dark:bg-teal-950 text-black dark:text-white border border-white'
                                : kid.status === 'Dead'
                                ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300/60'
                                : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                            }`}
                          >
                            {kid.status}
                          </span>
                          {kid.weaning_weight_kg && (
                            <div className="text-[11px] text-stone-600 dark:text-stone-400 font-mono">
                              Weaned: {formatWeight(kid.weaning_weight_kg)}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* 6. Action */}
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          id={`btn-view-kid-${kid.id}`}
                          onClick={() => handleOpenViewEdit(kid)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-50 hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-black dark:text-white rounded-xl text-xs font-bold border border-stone-200 dark:border-stone-700 cursor-pointer transition-all shadow-2xs hover:scale-102"
                          title="View and Edit Kid Details"
                        >
                          <Eye className="w-4 h-4" />
                          <span>View</span>
                        </button>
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
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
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
                <span className="font-bold font-mono">{selectedKid.birth_weight_kg ? `${selectedKid.birth_weight_kg} kg` : '—'}</span>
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
                    className="rounded text-emerald-600 focus:ring-stone-400 w-4 h-4 cursor-pointer"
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
                      className="w-full px-3 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 text-stone-900 dark:text-stone-100 font-semibold focus:ring-2 focus:ring-stone-400"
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
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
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
                    placeholder="e.g. 3.2"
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
                    placeholder="e.g. 3.2"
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
                  className="px-4 py-2 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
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
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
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
                  {(kidToRelease.weaning_weight_kg || kidToRelease.thirty_day_weight_kg || kidToRelease.birth_weight_kg)
                    ? `${kidToRelease.weaning_weight_kg || kidToRelease.thirty_day_weight_kg || kidToRelease.birth_weight_kg} kg`
                    : '—'}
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
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 font-semibold focus:ring-2 focus:ring-stone-400"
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
                    className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 font-medium focus:ring-2 focus:ring-stone-400"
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

      {/* View & Edit Kid Details Modal */}
      {viewEditKid && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl shadow-2xl max-w-2xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                  <Eye className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900 dark:text-white text-base flex items-center gap-2">
                    <span>Kid Profile & Details</span>
                    <span className="font-mono text-emerald-600 bg-emerald-50 dark:bg-emerald-950/80 px-2 py-0.5 rounded-md text-xs border border-white dark:border-stone-800">
                      #{viewEditKid.kid_tag}
                    </span>
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    View profile and edit kid tag, pedigree, weights, and status
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewEditKid(null)}
                className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Action Buttons Toolbar */}
            <div className="p-3 bg-stone-50 dark:bg-stone-800/60 rounded-2xl border border-stone-200 dark:border-stone-700 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTrajectoryKid(viewEditKid);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-stone-700 hover:bg-stone-100 dark:hover:bg-stone-600 text-stone-700 dark:text-stone-200 hover:text-black dark:hover:text-white border border-stone-200 dark:border-stone-600 text-xs font-bold transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  title="View ADG Growth Trajectory"
                >
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Trajectory</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPedigreeKid(viewEditKid);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-stone-700 hover:bg-sky-50 dark:hover:bg-sky-950/50 text-stone-700 dark:text-stone-200 hover:text-sky-700 dark:hover:text-sky-300 border border-stone-200 dark:border-stone-600 text-xs font-bold transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  title="View Pedigree Family Tree"
                >
                  <GitFork className="w-3.5 h-3.5 text-sky-600" />
                  <span>Lineage Tree</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    openWeanModal(viewEditKid);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-stone-700 hover:bg-amber-50 dark:hover:bg-amber-950/50 text-stone-700 dark:text-stone-200 hover:text-amber-700 dark:hover:text-amber-300 border border-stone-200 dark:border-stone-600 text-xs font-bold transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  title="Log 30-Day or Weaning Weight"
                >
                  <Scale className="w-3.5 h-3.5 text-amber-600" />
                  <span>Log Weight</span>
                </button>

                {viewEditKid.status !== 'Sold' && (
                  <button
                    type="button"
                    onClick={() => {
                      openReleaseModal(viewEditKid);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                    title="Release Kid to Main Adult Goat Registry"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Release to Herd</span>
                  </button>
                )}
              </div>

              {isOwner && (
                <button
                  type="button"
                  onClick={() => {
                    const kidToDelete = viewEditKid;
                    confirmDelete({
                      title: 'Delete Kid Record?',
                      itemName: `Kid #${kidToDelete.kid_tag}${kidToDelete.kid_name ? ` (${kidToDelete.kid_name})` : ''}`,
                      message: 'Are you sure you want to delete this kid record? This action cannot be undone.',
                      confirmText: 'Delete',
                      cancelText: 'Cancel',
                      onConfirm: async () => {
                        try {
                          await runWithLoading(
                            () => deleteKidGrowthRecord(kidToDelete.id),
                            `Deleting kid record ${kidToDelete.kid_tag}...`,
                            'Removing young stock from nursery registry'
                          );
                          showToast(`Kid record #${kidToDelete.kid_tag} deleted.`, 'info');
                          setViewEditKid(null);
                        } catch (err: any) {
                          showToast(err?.message || 'Failed to delete kid record', 'error');
                        }
                      },
                    });
                  }}
                  className="px-3 py-1.5 rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ml-auto"
                  title="Delete Record"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>

            {/* Editable Form */}
            <form onSubmit={handleSaveViewEditKid} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Kid Tag Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editKidTag}
                    onChange={e => setEditKidTag(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs font-mono font-bold rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400"
                    placeholder="e.g. KD-001"
                  />
                  <p className="text-[11px] text-stone-400 mt-0.5">Edit tag number (updates nursery and synced records)</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Kid Name
                  </label>
                  <input
                    type="text"
                    value={editKidName}
                    onChange={e => setEditKidName(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400"
                    placeholder="e.g. Daisy, Bella (optional)"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Gender <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={editKidGender}
                    onChange={e => setEditKidGender(e.target.value as 'Male' | 'Female')}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400 font-semibold"
                  >
                    <option value="Female">Female (Doe Kid)</option>
                    <option value="Male">Male (Buck Kid)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Breed <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editKidBreed}
                    onChange={e => setEditKidBreed(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400 font-semibold"
                    placeholder="e.g. Boer, Galla, Kalahari"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Date of Birth <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={editKidDob}
                    onChange={e => setEditKidDob(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              {/* Pedigree section */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Mother Tag (Dam)
                  </label>
                  <input
                    type="text"
                    value={editKidDamTag}
                    onChange={e => setEditKidDamTag(e.target.value)}
                    placeholder="e.g. B-083"
                    className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Father Tag (Sire)
                  </label>
                  <input
                    type="text"
                    value={editKidSireTag}
                    onChange={e => setEditKidSireTag(e.target.value)}
                    placeholder="e.g. Y-099"
                    className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              {/* Weights and Growth section */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Birth Weight (kg) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="15"
                    required
                    value={editKidBirthWeight}
                    onChange={e => setEditKidBirthWeight(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs font-mono font-bold rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    30-Day Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    max="30"
                    value={editKid30DayWeight}
                    onChange={e => setEditKid30DayWeight(e.target.value)}
                    placeholder="Not logged"
                    className="w-full px-3.5 py-2 text-xs font-mono font-bold rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Weaning Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="50"
                    value={editKidWeanWeight}
                    onChange={e => setEditKidWeanWeight(e.target.value)}
                    placeholder="Not weaned"
                    className="w-full px-3.5 py-2 text-xs font-mono font-bold rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              {/* Status and Target Weight */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Status <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={editKidStatus}
                    onChange={e => setEditKidStatus(e.target.value as any)}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400 font-bold"
                  >
                    <option value="Nursing">Nursing (Under Dam / Bottle)</option>
                    <option value="Weaned">Weaned (Solid Forage / Creep)</option>
                    <option value="Retained">Retained for Breeding Stock</option>
                    <option value="Sold">Sold / Marketed</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Target Weaning Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="5"
                    max="40"
                    value={editKidTargetWeanWeight}
                    onChange={e => setEditKidTargetWeanWeight(e.target.value)}
                    placeholder="15.0"
                    className="w-full px-3.5 py-2 text-xs font-mono rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400 font-bold"
                  />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Notes & Health Remarks
                </label>
                <textarea
                  rows={2}
                  value={editKidNotes}
                  onChange={e => setEditKidNotes(e.target.value)}
                  placeholder="Health notes, supplement feeding, vaccinations..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-900 dark:text-white focus:ring-2 focus:ring-stone-400"
                />
              </div>

              {/* Form Action Buttons */}
              <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-stone-200 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setViewEditKid(null)}
                  className="px-4 py-2 text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  Save Changes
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
