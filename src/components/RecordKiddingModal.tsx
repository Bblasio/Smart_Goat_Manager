import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useUnits } from '../context/UnitsContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { BreedingRecord, GoatRecord, KidGrowthRecord } from '../types';
import {
  X,
  Calendar,
  Tag,
  CheckCircle2,
  Lock,
  Plus,
  Trash2,
  Scale,
  Dna,
} from 'lucide-react';
import { GoatKidIcon } from './GoatKidIcon';
import { normalizeGoatGroup, getGroupBadgeStyle } from '../utils/breedingHelper';

export interface RecordKiddingModalProps {
  isOpen: boolean;
  onClose: () => void;
  breedingRecord: BreedingRecord | null;
  onSuccess?: (info: { damTag: string; kidsCount: number }) => void;
}

interface NewbornKidState {
  id: string;
  tag: string;
  name: string;
  gender: 'Female' | 'Male';
  birthWeight: string;
  breed: string;
  notes: string;
  group: 'A' | 'B' | 'C' | 'D';
}

export const RecordKiddingModal: React.FC<RecordKiddingModalProps> = ({
  isOpen,
  onClose,
  breedingRecord,
  onSuccess,
}) => {
  const {
    goats,
    breeding,
    updateBreeding,
    deleteBreeding,
    updateGoat,
    addGoat,
    addMultipleGoats,
    addKidGrowthRecord,
    addMultipleKidGrowthRecords,
    updateKidGrowthRecord,
    addHealth,
    kidGrowthRecords,
    activeRole,
  } = useFarm();
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { weightUnit } = useUnits();

  const todayStr = new Date().toISOString().split('T')[0];

  const [deliveryDate, setDeliveryDate] = useState<string>(todayStr);
  const [kids, setKids] = useState<NewbornKidState[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Helper to generate unique kid tag
  const generateKidTag = (additionalExisting: string[] = []): string => {
    const existingTags = new Set([
      ...goats.map(g => g.tag_number.toUpperCase()),
      ...kidGrowthRecords.map(k => k.kid_tag.toUpperCase()),
      ...additionalExisting.map(t => t.toUpperCase()),
    ]);

    let maxNum = 200;
    for (const tag of existingTags) {
      const match = tag.match(/KD[ -]?(\d+)/i);
      if (match) {
        const val = parseInt(match[1], 10);
        if (val > maxNum) maxNum = val;
      }
    }

    let nextNum = maxNum + 1;
    while (existingTags.has(`KD-${nextNum}`)) {
      nextNum++;
    }
    return `KD-${nextNum}`;
  };

  // Find Dam Doe and Sire Buck from herd records
  const damGoat = breedingRecord
    ? goats.find(
        g =>
          g.tag_number.toUpperCase() === breedingRecord.female_id.toUpperCase() ||
          g.id === breedingRecord.female_id
      )
    : null;

  const sireGoat = breedingRecord
    ? goats.find(
        g =>
          g.tag_number.toUpperCase() === breedingRecord.male_id.toUpperCase() ||
          g.id === breedingRecord.male_id
      )
    : null;

  const defaultBreed = damGoat?.breed || sireGoat?.breed || 'Boer';

  // Initialize form whenever modal opens with a breeding record: KEEP all registered kids intact
  useEffect(() => {
    if (isOpen && breedingRecord) {
      const actualOrToday = breedingRecord.actual_birth_date || todayStr;
      setDeliveryDate(actualOrToday);

      const femaleTag = breedingRecord.female_id.trim().toUpperCase();

      const defaultGroup = normalizeGoatGroup(damGoat?.group);

      // Priority 1: breedingRecord has registered_kids array
      if (breedingRecord.registered_kids && breedingRecord.registered_kids.length > 0) {
        setKids(
          breedingRecord.registered_kids.map((k, idx) => ({
            id: k.id || `kid-reg-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            tag: k.tag,
            name: k.name || '',
            gender: (k.gender === 'Male' ? 'Male' : 'Female') as ('Male' | 'Female'),
            birthWeight: String(k.birthWeight || '3.5'),
            breed: k.breed || defaultBreed,
            notes: k.notes || '',
            group: (k as any).group ? normalizeGoatGroup((k as any).group) : defaultGroup,
          }))
        );
        return;
      }

      // Priority 2: breedingRecord has kid_tags array
      if (breedingRecord.kid_tags && breedingRecord.kid_tags.length > 0) {
        const found = breedingRecord.kid_tags.map((tag, idx) => {
          const matchedNursery = kidGrowthRecords.find(k => k.kid_tag.toUpperCase() === tag.toUpperCase());
          const matchedGoat = goats.find(g => g.tag_number.toUpperCase() === tag.toUpperCase());
          return {
            id: matchedNursery?.id || matchedGoat?.id || `kid-tag-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            tag: tag,
            name: matchedNursery?.kid_name || matchedGoat?.name || '',
            gender: (matchedNursery?.gender || matchedGoat?.gender || (idx % 2 === 1 ? 'Male' : 'Female')) as ('Male' | 'Female'),
            birthWeight: matchedNursery?.birth_weight_kg ? String(matchedNursery.birth_weight_kg) : (matchedGoat?.weight_kg ? String(matchedGoat.weight_kg) : ''),
            breed: matchedNursery?.breed || matchedGoat?.breed || defaultBreed,
            notes: matchedNursery?.notes || '',
            group: normalizeGoatGroup(matchedGoat?.group || (matchedNursery as any)?.group || defaultGroup),
          };
        });
        setKids(found);
        return;
      }

      // Priority 3: Match from kidGrowthRecords by dam_tag and delivery/expected date
      const matchedKidsFromNursery = kidGrowthRecords.filter(k => {
        if (!k.dam_tag) return false;
        if (k.dam_tag.toUpperCase() !== femaleTag) return false;
        if (breedingRecord.actual_birth_date && k.dob === breedingRecord.actual_birth_date) return true;
        if (k.dob === breedingRecord.expected_birth) return true;
        return false;
      });

      if (matchedKidsFromNursery.length > 0) {
        setKids(
          matchedKidsFromNursery.map((k, idx) => ({
            id: k.id || `kid-match-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            tag: k.kid_tag,
            name: k.kid_name || '',
            gender: k.gender,
            birthWeight: k.birth_weight_kg ? String(k.birth_weight_kg) : '',
            breed: k.breed || defaultBreed,
            notes: k.notes || '',
            group: defaultGroup,
          }))
        );
        return;
      }

      // Priority 4: Fresh enrollment with 1 newborn kid
      setKids([
        {
          id: 'kid-' + Math.random().toString(36).slice(2, 7),
          tag: generateKidTag([]),
          name: '',
          gender: 'Female',
          birthWeight: '',
          breed: defaultBreed,
          notes: '',
          group: defaultGroup,
        },
      ]);
    }
  }, [isOpen, breedingRecord]);

  if (!isOpen || !breedingRecord) return null;

  // Add another kid (twins / triplets)
  const handleAddKid = () => {
    const currentTags = kids.map(k => k.tag);
    const defaultGroup = normalizeGoatGroup(damGoat?.group);
    setKids(prev => [
      ...prev,
      {
        id: 'kid-' + Math.random().toString(36).slice(2, 7),
        tag: generateKidTag(currentTags),
        name: '',
        gender: prev.length % 2 === 1 ? 'Male' : 'Female',
        birthWeight: '',
        breed: defaultBreed,
        notes: '',
        group: defaultGroup,
      },
    ]);
  };

  // Remove kid
  const handleRemoveKid = (index: number) => {
    if (kids.length <= 1) return;
    setKids(prev => prev.filter((_, idx) => idx !== index));
  };

  // Update field of specific kid
  const handleUpdateKid = (index: number, field: keyof NewbornKidState, val: string) => {
    setKids(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: val };
      return copy;
    });
  };

  // Days until expected due date
  const targetMidnight = new Date(breedingRecord.expected_birth);
  targetMidnight.setHours(0, 0, 0, 0);
  const todayMidnight = new Date();
  todayMidnight.setHours(0, 0, 0, 0);
  const daysUntilDue = Math.ceil((targetMidnight.getTime() - todayMidnight.getTime()) / (1000 * 60 * 60 * 24));
  const isDueReached = daysUntilDue <= 0;

  // Gestation variance calculation (days early or late)
  let gestationVarianceInfo = '';
  if (breedingRecord.mating_date && deliveryDate) {
    try {
      const matingD = new Date(breedingRecord.mating_date);
      const deliveryD = new Date(deliveryDate);
      const actualGestationDays = Math.round(
        (deliveryD.getTime() - matingD.getTime()) / (1000 * 60 * 60 * 24)
      );
      const expectedDays = breedingRecord.gestation_days || 150;
      const diff = actualGestationDays - expectedDays;

      if (diff === 0) {
        gestationVarianceInfo = `Delivered exactly on target gestation (${actualGestationDays} days)`;
      } else if (diff < 0) {
        gestationVarianceInfo = `Early delivery: Day ${actualGestationDays} (${Math.abs(diff)} days ahead of schedule)`;
      } else {
        gestationVarianceInfo = `Overdue delivery: Day ${actualGestationDays} (${diff} days post-schedule)`;
      }
    } catch {
      gestationVarianceInfo = '';
    }
  }

  // Submit Handler
  const handleConfirmDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    // Validation
    const enteredTags = new Set<string>();
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i];
      const cleanTag = k.tag.trim().toUpperCase();
      if (!cleanTag) {
        showToast(`Please enter an ear tag for Kid #${i + 1}`, 'warning');
        return;
      }
      if (enteredTags.has(cleanTag)) {
        showToast(`Duplicate tag "${cleanTag}". Ear tags must be unique.`, 'warning');
        return;
      }
      enteredTags.add(cleanTag);

      const parsedWeight = parseFloat(k.birthWeight);
      if (isNaN(parsedWeight) || parsedWeight <= 0) {
        showToast(`Please provide a valid birth weight for Kid #${i + 1}`, 'warning');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const femaleTag = breedingRecord.female_id.trim().toUpperCase();
      await runWithLoading(async () => {
      const maleTag = breedingRecord.male_id.trim().toUpperCase();
      const kidTags = kids.map(k => k.tag.trim().toUpperCase());
      const registeredKidsSummary = kids.map(k => ({
        id: k.id,
        tag: k.tag.trim().toUpperCase(),
        name: k.name.trim() || '',
        gender: k.gender,
        birthWeight: k.birthWeight,
        breed: k.breed.trim() || defaultBreed,
        notes: k.notes.trim() || '',
      }));

      // 1. Mark breeding record as Delivered so it is retained in the functional Delivered section
      await updateBreeding(breedingRecord.id, {
        status: 'Delivered',
        delivered_date: deliveryDate,
        actual_birth_date: deliveryDate,
        kids_born: kids.length,
        kid_tags: kidTags,
        registered_kids: registeredKidsSummary,
        notes: `Delivered on ${deliveryDate}. Kids: ${kidTags.join(', ')}`,
      });

      // Also ensure any other active (non-delivered) breeding records for this same dam are cleaned up
      const otherActiveForDam = breeding.filter(
        b =>
          b.id !== breedingRecord.id &&
          b.female_id.trim().toUpperCase() === femaleTag &&
          b.status !== 'Delivered'
      );
      if (activeRole === 'Owner') {
        for (const other of otherActiveForDam) {
          await deleteBreeding(other.id);
        }
      }

      // 2. Update Dam doe to Active status (no longer Pregnant)
      const matchedDam = goats.find(
        g =>
          g.tag_number.trim().toUpperCase() === femaleTag ||
          g.id === breedingRecord.female_id ||
          (g.name && g.name.trim().toUpperCase() === femaleTag)
      );
      if (matchedDam) {
        await updateGoat(matchedDam.id, { status: 'Active' });
      }

      // 3. Add Health Record confirming successful delivery and post-partum health
      await addHealth({
        goat_id: femaleTag,
        condition: `Successful Kidding Delivery (${kids.length} kid${kids.length > 1 ? 's' : ''})`,
        treatment: 'Post-partum recovery observation. Maternal nursing & colostrum suckling active.',
        checkup_date: deliveryDate,
        checkup_type: 'Routine',
        status: 'Healthy',
        is_pregnant: false,
        vet_name: 'Attended Kidding',
      });

      // 4. Register EVERY newborn kid into Herd Records (`goats`) AND Nursery & Growth Tracker (`kidGrowthRecords`)
      const newGoatsToAdd: Omit<GoatRecord, 'id' | 'created_at'>[] = [];
      const newKidsToEnroll: Omit<KidGrowthRecord, 'id' | 'created_at'>[] = [];

      for (const kid of kids) {
        const cleanTag = kid.tag.trim().toUpperCase();
        const cleanName = kid.name.trim() || undefined;
        const kidBreed = kid.breed.trim() || defaultBreed;
        const rawWeight = parseFloat(kid.birthWeight);
        // Convert to standard kg if user entered in lbs
        const weightKg = !isNaN(rawWeight) && rawWeight > 0
          ? (weightUnit === 'lbs' ? Number((rawWeight / 2.20462).toFixed(2)) : rawWeight)
          : undefined;

        // If kid already exists in goats (e.g. pre-existing), sync pedigree & status if Owner
        const existingGoat = goats.find(g => g.tag_number.toUpperCase() === cleanTag);
        if (existingGoat) {
          if (activeRole === 'Owner') {
            await updateGoat(existingGoat.id, {
              name: cleanName || existingGoat.name,
              breed: kidBreed,
              gender: kid.gender,
              status: 'Active',
              dob: deliveryDate,
              weight_kg: weightKg,
              dam_tag: femaleTag,
              sire_tag: maleTag,
            });
          }
        } else {
          newGoatsToAdd.push({
            tag_number: cleanTag,
            name: cleanName,
            breed: kidBreed,
            gender: kid.gender,
            status: 'Active',
            dob: deliveryDate,
            weight_kg: weightKg,
            dam_tag: femaleTag,
            sire_tag: maleTag,
            group: kid.group,
          });
        }

        // Check if kid already exists in kidGrowthRecords
        const existingKidGrowth = kidGrowthRecords.find(k => k.kid_tag.toUpperCase() === cleanTag);
        if (existingKidGrowth) {
          if (activeRole === 'Owner') {
            await updateKidGrowthRecord(existingKidGrowth.id, {
              kid_name: cleanName,
              gender: kid.gender,
              breed: kidBreed,
              dob: deliveryDate,
              dam_tag: femaleTag,
              sire_tag: maleTag,
              birth_weight_kg: weightKg,
              notes: kid.notes.trim() || `Born via confirmed delivery on ${deliveryDate} from Dam ${femaleTag} & Sire ${maleTag}`,
            });
          }
        } else {
          newKidsToEnroll.push({
            kid_tag: cleanTag,
            kid_name: cleanName,
            gender: kid.gender,
            breed: kidBreed,
            dob: deliveryDate,
            dam_tag: femaleTag,
            sire_tag: maleTag,
            birth_weight_kg: weightKg,
            target_weaning_weight_kg: 15.0,
            status: 'Nursing',
            notes: kid.notes.trim() || `Born via confirmed delivery on ${deliveryDate} from Dam ${femaleTag} & Sire ${maleTag}`,
          });
        }
      }

      // Add kids to herd records
      if (newGoatsToAdd.length > 0) {
        await addMultipleGoats(newGoatsToAdd);
      }

      // Batch enroll nursery kids
      if (newKidsToEnroll.length > 0) {
        await addMultipleKidGrowthRecords(newKidsToEnroll);
      }

      showToast(
        `Birth confirmed for ${femaleTag} (${kids.length} kid${kids.length > 1 ? 's' : ''}). Dam is now Active.`,
        'success'
      );

      if (onSuccess) {
        onSuccess({ damTag: femaleTag, kidsCount: kids.length });
      }

      }, `Recording Kidding Delivery for ${femaleTag}...`, `Registering ${kids.length} newborn kids and updating herd records`);
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Failed to record birth', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-kidding-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
    >
      <div className="bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative space-y-5 my-8">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-emerald-200/75 dark:border-emerald-800/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-200 dark:border-emerald-800">
              <GoatKidIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 id="record-kidding-title" className="text-lg font-bold text-stone-900 dark:text-stone-100">
                {breedingRecord.status === 'Delivered'
                  ? `Manage Delivered Kids • Dam ${breedingRecord.female_id}`
                  : 'Record Goat Delivery & Add Kid'}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {breedingRecord.status === 'Delivered'
                  ? `Delivery recorded on ${breedingRecord.actual_birth_date || 'schedule'}. Manage or update registered kids from this kidding.`
                  : 'Log the birth, automatically set breeding status to Delivered, reset doe to Active, and register newborn kids.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delivery modal"
            className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Breeding Pair Information (Auto-linked from breeding record) */}
        <div className="p-3.5 rounded-xl bg-emerald-50/45 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/50 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
            <span className="font-semibold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
              <Dna className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Official Breeding Record Pair</span>
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-stone-500 dark:text-stone-400">
                Mating: {breedingRecord.mating_date} • Due: {breedingRecord.expected_birth}
              </span>
              {breedingRecord.status === 'Delivered' ? (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Delivered</span>
                </span>
              ) : (
                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                  isDueReached
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700'
                    : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-700'
                }`}>
                  {isDueReached ? 'Due Date Reached' : `${daysUntilDue}d until Due`}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Mother Doe */}
            <div className="p-2.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700/80 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-stone-400 block">
                  Mother (Dam Tag)
                </span>
                <span className="text-sm font-extrabold text-stone-900 dark:text-stone-100 font-mono">
                  {breedingRecord.female_id}
                </span>
                {damGoat?.name && (
                  <span className="text-xs text-stone-500 block">{damGoat.name}</span>
                )}
              </div>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold">
                <Lock className="w-3 h-3 text-emerald-600" />
                <span>Auto-picked</span>
              </div>
            </div>

            {/* Father Buck */}
            <div className="p-2.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700/80 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-stone-400 block">
                  Father (Sire Tag)
                </span>
                <span className="text-sm font-extrabold text-stone-900 dark:text-stone-100 font-mono">
                  {breedingRecord.male_id}
                </span>
                {sireGoat?.name && (
                  <span className="text-xs text-stone-500 block">{sireGoat.name}</span>
                )}
              </div>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-semibold">
                <Lock className="w-3 h-3 text-emerald-600" />
                <span>Auto-picked</span>
              </div>
            </div>
          </div>

          {gestationVarianceInfo && (
            <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-md border border-emerald-200 dark:border-emerald-800">
              {gestationVarianceInfo}
            </p>
          )}
        </div>

        {/* Form Body */}
        <form onSubmit={handleConfirmDelivery} className="space-y-4">
          {/* Delivery Date */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
              Actual Delivery / Kidding Date *
            </label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                id="input-delivery-date"
                value={deliveryDate}
                max={todayStr}
                onChange={e => setDeliveryDate(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-stone-300 dark:border-stone-700 rounded-xl text-sm bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                required
              />
            </div>
          </div>

          {/* Kids List Section */}
          <div className="space-y-3">

            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                <GoatKidIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Newborn Kids ({kids.length})</span>
              </span>
              <button
                type="button"
                id="btn-add-kid-entry"
                onClick={handleAddKid}
                className="text-xs font-semibold text-stone-800 dark:text-stone-200 hover:text-black dark:hover:text-white flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Kid (Twins/Triplets)</span>
              </button>
            </div>

            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
              {kids.map((kid, idx) => (
                <div
                  key={kid.id}
                  className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-700/80 bg-stone-50/50 dark:bg-stone-800/40 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-black flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <span>Kid #{idx + 1}</span>
                    </span>

                    {kids.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveKid(idx)}
                        className="text-stone-400 hover:text-rose-600 p-1 rounded-md transition-colors"
                        title="Remove kid"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Kid Tag */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1">
                          <span>Ear Tag Number *</span>
                          <span className="text-[10px] font-normal text-emerald-700 dark:text-emerald-400">(Auto-suggested)</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleUpdateKid(idx, 'tag', generateKidTag(kids.filter((_, i) => i !== idx).map(k => k.tag)))}
                          className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-0.5"
                        >
                          <Tag className="w-2.5 h-2.5" />
                          <span>Generate</span>
                        </button>
                      </div>
                      <div className="relative">
                        <Tag className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          autoFocus={idx === 0}
                          value={kid.tag}
                          onChange={e => handleUpdateKid(idx, 'tag', e.target.value.toUpperCase())}
                          placeholder="e.g. KD-105"
                          className="w-full pl-8 pr-2.5 py-1.5 border border-emerald-400 dark:border-emerald-600 dark:bg-stone-800 rounded-lg text-xs font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-emerald-500 text-stone-900 dark:text-stone-100"
                          required
                        />
                      </div>
                    </div>

                    {/* Kid Name */}
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                        Kid Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={kid.name}
                        onChange={e => handleUpdateKid(idx, 'name', e.target.value)}
                        placeholder="e.g. Daisy, Atlas"
                        className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 dark:bg-stone-800 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500 text-stone-900 dark:text-stone-100"
                      />
                    </div>

                    {/* Gender */}
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                        Gender *
                      </label>
                      <select
                        value={kid.gender}
                        onChange={e => handleUpdateKid(idx, 'gender', e.target.value as 'Female' | 'Male')}
                        className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 dark:bg-stone-800 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 text-stone-900 dark:text-stone-100"
                      >
                        <option value="Female">♀ Female (Doeling)</option>
                        <option value="Male">♂ Male (Buckling)</option>
                      </select>
                    </div>

                    {/* Herd Group */}
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                        Herd Group *
                      </label>
                      <select
                        value={kid.group}
                        onChange={e => handleUpdateKid(idx, 'group', e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-stone-300 dark:border-stone-700 dark:bg-stone-800 rounded-lg text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-stone-900 dark:text-stone-100"
                      >
                        <option value="A">Group A</option>
                        <option value="B">Group B</option>
                        <option value="C">Group C</option>
                        <option value="D">Group D</option>
                      </select>
                    </div>

                    {/* Birth Weight */}
                    <div>
                      <label className="block text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                        Birth Weight ({weightUnit}) *
                      </label>
                      <div className="relative">
                        <Scale className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="number"
                          step="0.1"
                          min="0.5"
                          max="20"
                          value={kid.birthWeight}
                          onChange={e => handleUpdateKid(idx, 'birthWeight', e.target.value)}
                          placeholder="3.5"
                          className="w-full pl-8 pr-2.5 py-1.5 border border-stone-300 dark:border-stone-700 dark:bg-stone-800 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 text-stone-900 dark:text-stone-100"
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Clean Status Line */}
          <div className="p-2.5 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800/80 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
            <span className="font-semibold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Registers newborn kids into herd &amp; restores Dam to Active</span>
            </span>
            <span className="font-mono font-bold text-[11px] text-emerald-800 dark:text-emerald-300">
              {kids.length} {kids.length === 1 ? 'Kid' : 'Kids'}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-emerald-200/75 dark:border-emerald-800/50">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              id="btn-confirm-kidding-submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-xs flex items-center gap-1.5 active:scale-98 disabled:opacity-50"
            >
              <GoatKidIcon className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? 'Saving Delivery...'
                  : breedingRecord.status === 'Delivered'
                  ? `Save Registered Kids (${kids.length} Kid${kids.length > 1 ? 's' : ''})`
                  : `Confirm Birth & Add ${kids.length} Kid${kids.length > 1 ? 's' : ''}`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
