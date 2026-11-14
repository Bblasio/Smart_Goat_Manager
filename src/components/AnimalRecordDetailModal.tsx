import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useUnits } from '../context/UnitsContext';
import { AppView, GoatRecord, RecordType } from '../types';
import { exportGoatInformationPDF } from '../utils/pdfExport';
import { getGoatAgeInMonths } from '../utils/dateHelper';
import { isBreedingEligible } from '../utils/breedingHelper';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  X,
  GitFork,
  Edit2,
  Download,
  Printer,
  ExternalLink,
  Plus,
  Scale,
  Check,
  TrendingUp,
  Stethoscope,
  Sparkles,
  Shield,
  GitMerge,
  Baby,
  Milk,
  DollarSign,
  Skull,
} from 'lucide-react';

interface AnimalRecordDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  goat: GoatRecord | null;
  onEditGoat?: (goat: GoatRecord) => void;
  onViewPedigree?: (goat: GoatRecord) => void;
  onOpenAddRecord?: (type: RecordType, prefillGoatTag?: string) => void;
  onSelectGoatByTag?: (tagNumber: string) => void;
  onNavigate?: (view: AppView, subTab?: string) => void;
}

export const AnimalRecordDetailModal: React.FC<AnimalRecordDetailModalProps> = ({
  isOpen,
  onClose,
  goat,
  onEditGoat,
  onViewPedigree,
  onOpenAddRecord,
  onSelectGoatByTag,
  onNavigate,
}) => {
  const {
    goats,
    health,
    breeding,
    milk,
    sales,
    mortalities,
    kidGrowthRecords,
    vaccinationEvents,
    doeFlushingRecords,
    buckConditioningRecords,
    user,
    addGoatWeightRecord,
    addDoeFlushingRecord,
    addBuckConditioningRecord,
    logActivity,
  } = useFarm();
  const { showToast } = useToast();
  const { formatCurrency } = useUnits();

  // Inline weight logging state for adults and kids (empty by default, opened on click)
  const [showAddWeightInput, setShowAddWeightInput] = useState(false);
  const [newWeightVal, setNewWeightVal] = useState<string>('');
  const [newWeightDate, setNewWeightDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [isSavingWeight, setIsSavingWeight] = useState(false);

  const normalizeTag = (tag?: string): string => {
    if (!tag) return '';
    return tag.replace(/^#+/, '').trim().toLowerCase();
  };

  // Resolve active goat record from live context
  const activeGoat = useMemo(() => {
    if (!goat) return null;
    const tag = normalizeTag(goat.tag_number);
    const found = goats.find(g => g.id === goat.id || normalizeTag(g.tag_number) === tag);
    return found || goat;
  }, [goat, goats]);

  const currentGoat = activeGoat || goat;

  useEffect(() => {
    setShowAddWeightInput(false);
    setNewWeightVal('');
    setNewWeightDate(new Date().toISOString().split('T')[0]);
  }, [currentGoat?.id, isOpen]);

  // Format date helper
  const formatDateDisplay = (dateString?: string) => {
    if (!dateString) return '—';
    try {
      const parts = dateString.split('-');
      if (parts.length === 3) {
        const [year, month, day] = parts;
        const d = new Date(parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10));
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      }
      return new Date(dateString).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    } catch {
      return dateString;
    }
  };

  // Format current date for document header
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const todayFormatted = useMemo(() => {
    return new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }, []);

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Calculate age helper
  const calculateAge = (dobString?: string): string => {
    if (!dobString) return '—';
    const birth = new Date(dobString);
    if (isNaN(birth.getTime())) return '—';
    const now = new Date();
    let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth());
    if (now.getDate() < birth.getDate()) months--;
    if (months < 0) return 'Newborn';
    if (months < 1) {
      const days = Math.floor((now.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24));
      return `${Math.max(1, days)} days old`;
    }
    if (months < 12) return `${months} mo${months > 1 ? 's' : ''}`;
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    return `${years} yr${years > 1 ? 's' : ''}${remainingMonths > 0 ? ` ${remainingMonths}m` : ''}`;
  };

  // Biological age and kid check
  const ageMonths = useMemo(() => {
    if (!currentGoat?.dob) return null;
    return getGoatAgeInMonths(currentGoat.dob);
  }, [currentGoat?.dob]);

  const isYoungKid = useMemo(() => {
    if (!currentGoat) return false;
    if (ageMonths !== null) return ageMonths < 12;
    const tagUpper = (currentGoat.tag_number || '').toUpperCase();
    return (
      tagUpper.startsWith('K-') ||
      tagUpper.startsWith('YG-') ||
      (currentGoat.status as string) === 'Nursery' ||
      String(currentGoat.group || '').toLowerCase() === 'nursery' ||
      (currentGoat.weight_kg !== undefined && currentGoat.weight_kg < 16) ||
      (kidGrowthRecords || []).some(k => normalizeTag(k.kid_tag) === normalizeTag(currentGoat.tag_number))
    );
  }, [currentGoat, ageMonths, kidGrowthRecords]);

  // Sale, Mortality, and Kid Nursery cross-checks for accurate lifecycle gating
  const goatSaleRecord = useMemo(() => {
    if (!currentGoat) return null;
    const tag = normalizeTag(currentGoat.tag_number);
    const id = currentGoat.id;
    return sales.find(s => {
      const sTag = normalizeTag(s.goat_id);
      return (sTag && sTag === tag) || s.goat_id === id;
    }) || null;
  }, [currentGoat, sales]);

  const goatMortalityRecord = useMemo(() => {
    if (!currentGoat) return null;
    const tag = normalizeTag(currentGoat.tag_number);
    const id = currentGoat.id;
    return mortalities.find(m => {
      const mTag = normalizeTag(m.goat_id);
      return (mTag && mTag === tag) || m.goat_id === id;
    }) || null;
  }, [currentGoat, mortalities]);

  const matchingKidRecord = useMemo(() => {
    if (!currentGoat) return null;
    const tag = normalizeTag(currentGoat.tag_number);
    return (kidGrowthRecords || []).find(
      k => normalizeTag(k.kid_tag) === tag || k.id === currentGoat.id
    ) || null;
  }, [currentGoat, kidGrowthRecords]);

  // Status & Eligibility checks
  const rawStatus = (currentGoat?.status || 'Active').trim().toLowerCase();
  const kidRawStatus = (matchingKidRecord?.status || '').trim().toLowerCase();
  const isDeadOrDeceased = Boolean(
    currentGoat &&
      (rawStatus === 'dead' ||
        rawStatus === 'deceased' ||
        kidRawStatus === 'dead' ||
        kidRawStatus === 'deceased' ||
        Boolean(currentGoat.death_date) ||
        Boolean(goatMortalityRecord))
  );
  const isSold = Boolean(
    currentGoat &&
      !isDeadOrDeceased &&
      (rawStatus === 'sold' || kidRawStatus === 'sold' || Boolean(goatSaleRecord))
  );
  const isPendingDeathConfirmation = Boolean(
    currentGoat &&
      !isDeadOrDeceased &&
      !isSold &&
      (rawStatus === 'awaiting vet' || currentGoat.awaiting_vet_confirmation)
  );
  const isInQuarantine = !isDeadOrDeceased && !isSold && rawStatus === 'quarantine';
  const isAliveOnFarm = Boolean(
    currentGoat && !isDeadOrDeceased && !isSold && !isPendingDeathConfirmation
  );
  const effectiveExitDateStr = (
    goatMortalityRecord?.death_date ||
    currentGoat?.death_date ||
    goatSaleRecord?.sale_date ||
    ''
  ).split('T')[0];
  const displayAnimalStatus = isDeadOrDeceased
    ? 'Dead'
    : isSold
    ? 'Sold'
    : (currentGoat?.status || 'Active');

  const activePregnancyRecord = useMemo(() => {
    if (!currentGoat || isYoungKid || currentGoat.gender !== 'Female') return null;
    const cleanTag = normalizeTag(currentGoat.tag_number);
    return (
      (breeding || []).find(b => {
        const fTag = normalizeTag(b.female_id);
        const st = (b.status || '').toLowerCase();
        const cs = (b.conception_status || '').toLowerCase();
        return fTag === cleanTag && st !== 'delivered' && st !== 'failed' && cs !== 'failed';
      }) || null
    );
  }, [currentGoat, isYoungKid, breeding]);

  const isConfirmedPregnantDoe = useMemo(() => {
    if (!currentGoat || isYoungKid || currentGoat.gender !== 'Female') return false;
    if (rawStatus === 'pregnant') return true;
    return (
      activePregnancyRecord?.conception_status === 'Confirmed' ||
      (activePregnancyRecord as any)?.pregnancy_status === 'Confirmed'
    );
  }, [currentGoat, isYoungKid, rawStatus, activePregnancyRecord]);

  const hasPendingUltrasoundRecord = Boolean(activePregnancyRecord && !isConfirmedPregnantDoe);

  const isAlreadyInFlushing = useMemo(() => {
    if (!currentGoat || isYoungKid || currentGoat.gender !== 'Female') return false;
    const cleanTag = normalizeTag(currentGoat.tag_number);
    return (doeFlushingRecords || []).some(r => normalizeTag(r.doe_tag) === cleanTag);
  }, [currentGoat, isYoungKid, doeFlushingRecords]);

  const isAlreadyInConditioning = useMemo(() => {
    if (!currentGoat || isYoungKid || currentGoat.gender !== 'Male') return false;
    const cleanTag = normalizeTag(currentGoat.tag_number);
    return (buckConditioningRecords || []).some(
      r => normalizeTag(r.buck_tag) === cleanTag && r.health_status !== 'Flagged'
    );
  }, [currentGoat, isYoungKid, buckConditioningRecords]);

  const isFlushingEligible = useMemo(() => {
    if (!currentGoat || isYoungKid || rawStatus !== 'active' || currentGoat.gender !== 'Female') return false;
    if (isConfirmedPregnantDoe || hasPendingUltrasoundRecord || isAlreadyInFlushing) return false;
    if (ageMonths !== null && ageMonths < 12) return false;
    const wt = currentGoat.weight_kg;
    if (wt !== undefined && wt !== null && wt > 0 && wt < 25) return false;
    return isBreedingEligible(currentGoat, 'Female');
  }, [currentGoat, isYoungKid, rawStatus, isConfirmedPregnantDoe, hasPendingUltrasoundRecord, isAlreadyInFlushing, ageMonths]);

  const isBuckConditioningEligible = useMemo(() => {
    if (!currentGoat || isYoungKid || rawStatus !== 'active' || currentGoat.gender !== 'Male') return false;
    if (isAlreadyInConditioning) return false;
    if (ageMonths !== null && ageMonths < 12) return false;
    const wt = currentGoat.weight_kg;
    if (wt !== undefined && wt !== null && wt > 0 && wt < 35) return false;
    return isBreedingEligible(currentGoat, 'Male');
  }, [currentGoat, isYoungKid, rawStatus, isAlreadyInConditioning, ageMonths]);

  const isMatingEligible = useMemo(() => {
    if (!currentGoat || isYoungKid || !isAliveOnFarm || isInQuarantine) return false;
    if (currentGoat.gender === 'Female') {
      return isAlreadyInFlushing && !isConfirmedPregnantDoe && !hasPendingUltrasoundRecord;
    }
    if (currentGoat.gender === 'Male') {
      return isAlreadyInConditioning;
    }
    return false;
  }, [currentGoat, isYoungKid, isAliveOnFarm, isInQuarantine, isAlreadyInFlushing, isConfirmedPregnantDoe, hasPendingUltrasoundRecord, isAlreadyInConditioning]);

  const isBirthEligible = isAliveOnFarm && !isYoungKid && currentGoat?.gender === 'Female' && isConfirmedPregnantDoe;
  const isMilkEligible = isAliveOnFarm && !isInQuarantine && !isYoungKid && currentGoat?.gender === 'Female';
  const isSaleEligible = isAliveOnFarm && !isInQuarantine && !isConfirmedPregnantDoe;

  // (Sale & mortality records resolved above for lifecycle gating)

  // Comprehensive Weight Gain History Mechanism for Adults & Kids (Strictly Factual)
  const weightRecordHistory = useMemo(() => {
    if (!currentGoat) return [];
    const tag = normalizeTag(currentGoat.tag_number);

    // Determine if animal is a kid (age < 12 months, or registered in kid nursery/growth tracker)
    const isKid = Boolean(
      (currentGoat.dob && (Date.now() - new Date(currentGoat.dob).getTime()) < 365 * 24 * 60 * 60 * 1000) ||
      (kidGrowthRecords || []).some(k => normalizeTag(k.kid_tag) === tag)
    );

    const kidRecord = (kidGrowthRecords || []).find(k => normalizeTag(k.kid_tag) === tag);
    const birthDate = kidRecord?.dob || currentGoat.dob;
    const intakeDate = currentGoat.created_at ? currentGoat.created_at.split('T')[0] : todayStr;

    // Build raw records list preserving every recorded measurement (strictly factual, never fabricated)
    let rawEntries: Array<{ id?: string; date: string; weight: number; source?: string; notes?: string }> = [];

    if (Array.isArray(currentGoat.weight_logs) && currentGoat.weight_logs.length > 0) {
      rawEntries = currentGoat.weight_logs
        .filter(l => l.weight_kg !== undefined && l.weight_kg !== null && Number(l.weight_kg) > 0)
        .map(l => ({
          id: l.id,
          date: l.date,
          weight: Number(l.weight_kg),
          notes: l.notes,
        }));
    } else {
      const recordedBirthWt = kidRecord?.birth_weight_kg && Number(kidRecord.birth_weight_kg) > 0
        ? Number(kidRecord.birth_weight_kg)
        : (currentGoat as any).birth_weight_kg && Number((currentGoat as any).birth_weight_kg) > 0
        ? Number((currentGoat as any).birth_weight_kg)
        : undefined;

      if (isKid && birthDate && recordedBirthWt !== undefined) {
        rawEntries.push({
          date: birthDate,
          weight: recordedBirthWt,
          notes: 'Birth weight',
        });
      }

      if (currentGoat.weight_kg !== undefined && currentGoat.weight_kg !== null && Number(currentGoat.weight_kg) > 0) {
        const currentWt = Number(currentGoat.weight_kg);
        if (recordedBirthWt === undefined || currentWt !== recordedBirthWt) {
          rawEntries.push({
            date: intakeDate,
            weight: currentWt,
            notes: isKid && recordedBirthWt !== undefined ? 'Current weigh-in' : 'Initial recorded weight',
          });
        }
      }
    }

    // Sort chronologically (earliest first, latest appearing LAST)
    rawEntries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Calculate changes and ADG across factual entries
    return rawEntries.map((entry, idx) => {
      let changeStr = '—';
      let dailyGainStr = '—';
      let ageAtDate = '—';
      let ageDays = 0;

      if (currentGoat.dob) {
        const bTime = new Date(currentGoat.dob).getTime();
        const eTime = new Date(entry.date).getTime();
        ageDays = Math.max(0, Math.floor((eTime - bTime) / (1000 * 60 * 60 * 24)));
        if (ageDays <= 3) {
          ageAtDate = 'At birth';
        } else if (ageDays < 30) {
          ageAtDate = `${ageDays} days`;
        } else if (ageDays < 365) {
          ageAtDate = `${Math.floor(ageDays / 30.4)} mos`;
        } else {
          const yrs = Math.floor(ageDays / 365);
          const remMos = Math.floor((ageDays % 365) / 30.4);
          ageAtDate = `${yrs} yr${yrs > 1 ? 's' : ''}${remMos > 0 ? ` ${remMos}m` : ''}`;
        }
      }

      if (idx > 0) {
        const prev = rawEntries[idx - 1];
        const diff = Number((entry.weight - prev.weight).toFixed(1));
        changeStr = (diff >= 0 ? `+${diff}` : `${diff}`) + ' kg';

        const days = Math.max(
          1,
          Math.round(
            (new Date(entry.date).getTime() - new Date(prev.date).getTime()) /
              (1000 * 60 * 60 * 24)
          )
        );
        const dailyGainG = Math.round((diff / days) * 1000);
        dailyGainStr = (dailyGainG >= 0 ? `+${dailyGainG}` : `${dailyGainG}`) + ' g/d';
      }

      return {
        no: idx + 1,
        date: formatDateDisplay(entry.date),
        rawDate: entry.date,
        weight: `${entry.weight} kg`,
        rawWeight: entry.weight,
        change: changeStr,
        dailyGain: dailyGainStr,
        ageAtDate,
        ageDays,
        source: entry.source,
      };
    });
  }, [currentGoat, kidGrowthRecords, todayStr]);

  // Chart Data for Weight-for-Age Line Graph
  const weightAgeChartData = useMemo(() => {
    if (!currentGoat || weightRecordHistory.length === 0) return [];

    const isMeatBreed = ['boer', 'meat', 'kalahari'].some(b =>
      (currentGoat.breed || '').toLowerCase().includes(b)
    );

    const getBreedTargetWeight = (ageDays: number): number => {
      const birthBase = isMeatBreed ? 3.5 : 3.2;
      if (ageDays <= 0) return birthBase;
      const ageMonths = ageDays / 30.4;
      if (ageMonths <= 1) return Number((birthBase + ageMonths * (isMeatBreed ? 4.8 : 4.0)).toFixed(1));
      if (ageMonths <= 3) return Number((7.2 + (ageMonths - 1) * (isMeatBreed ? 4.2 : 3.6)).toFixed(1));
      if (ageMonths <= 6) return Number((14.4 + (ageMonths - 3) * (isMeatBreed ? 3.6 : 3.0)).toFixed(1));
      if (ageMonths <= 12) return Number((23.4 + (ageMonths - 6) * (isMeatBreed ? 2.6 : 2.0)).toFixed(1));
      const matureTarget = isMeatBreed
        ? currentGoat.gender === 'Male' ? 65 : 50
        : currentGoat.gender === 'Male' ? 55 : 42;
      const progressRatio = Math.min(1, (ageMonths - 12) / 12);
      return Number((35.4 + (matureTarget - 35.4) * progressRatio).toFixed(1));
    };

    return weightRecordHistory.map(rec => {
      return {
        date: rec.date,
        rawDate: rec.rawDate,
        age: rec.ageAtDate !== '—' ? rec.ageAtDate.replace(' old', '') : rec.date,
        shortLabel: rec.ageAtDate !== '—' ? rec.ageAtDate.replace(' old', '') : rec.date,
        label: `${rec.date} (${rec.ageAtDate !== '—' ? rec.ageAtDate : 'Recorded'})`,
        weight: rec.rawWeight,
        targetWeight: getBreedTargetWeight(rec.ageDays || 0),
        change: rec.change,
        dailyGain: rec.dailyGain,
        source: rec.source,
      };
    });
  }, [currentGoat, weightRecordHistory]);

  // Summary Metrics for Weight Progression
  const weightMetrics = useMemo(() => {
    if (weightRecordHistory.length === 0) {
      return { totalGainKg: 0, overallADG: 0, count: 0, latestWeight: 0, firstWeight: 0 };
    }
    const first = weightRecordHistory[0];
    const last = weightRecordHistory[weightRecordHistory.length - 1];
    const totalGainKg = Number((last.rawWeight - first.rawWeight).toFixed(1));
    const totalDays = Math.max(
      1,
      Math.round(
        (new Date(last.rawDate).getTime() - new Date(first.rawDate).getTime()) /
          (1000 * 60 * 60 * 24)
      )
    );
    const overallADG = weightRecordHistory.length > 1 ? Math.round((totalGainKg / totalDays) * 1000) : 0;

    return {
      totalGainKg,
      overallADG,
      count: weightRecordHistory.length,
      latestWeight: last.rawWeight,
      firstWeight: first.rawWeight,
    };
  }, [weightRecordHistory]);

  // Handler for saving new weight directly on the animal profile
  const handleSaveInlineWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentGoat || !newWeightVal) return;
    const valNum = parseFloat(newWeightVal);
    if (isNaN(valNum) || valNum <= 0) return;

    try {
      setIsSavingWeight(true);
      await addGoatWeightRecord(currentGoat.id, valNum, newWeightDate, 'Routine weigh-in');
      setShowAddWeightInput(false);
      setNewWeightVal('');
    } catch (err) {
      console.error('Failed to save weight record:', err);
    } finally {
      setIsSavingWeight(false);
    }
  };

  // Health records for this goat
  const goatHealthRecords = useMemo(() => {
    if (!currentGoat) return [];
    const tag = normalizeTag(currentGoat.tag_number);
    const id = currentGoat.id;
    const dobDateStr = currentGoat.dob ? currentGoat.dob.split('T')[0] : '';
    const isExited = isDeadOrDeceased || isSold;

    const list: Array<{
      no: number;
      id: string;
      date: string;
      rawDate: string;
      type: 'Quarantine' | 'Vaccination' | 'Health check' | 'Treatment' | 'Deworming';
      details: string;
      dose: string;
      vet: string;
      nextDue: string;
    }> = [];

    // From Health records (stop non-mortality clinical records after exit date)
    health
      .filter(h => {
        const hTag = normalizeTag(h.goat_id);
        const matchesAnimal = (hTag && hTag === tag) || h.goat_id === id;
        if (!matchesAnimal) return false;
        const hDate = (h.checkup_date || '').split('T')[0];
        const isMortalityCheck = h.checkup_type === 'Mortality' || h.status === 'Deceased';
        if (isExited && !isMortalityCheck && effectiveExitDateStr && hDate && hDate > effectiveExitDateStr) {
          return false;
        }
        return true;
      })
      .forEach(h => {
        let mappedType: 'Quarantine' | 'Vaccination' | 'Health check' | 'Treatment' | 'Deworming' = 'Health check';
        if (h.checkup_type === 'Vaccination') mappedType = 'Vaccination';
        else if (h.checkup_type === 'Deworming') mappedType = 'Deworming';
        else if (h.treatment && h.treatment.trim().length > 0) mappedType = 'Treatment';
        else if (h.checkup_type === 'Quarantine') mappedType = 'Quarantine';

        list.push({
          no: 0,
          id: h.id,
          date: formatDateDisplay(h.checkup_date),
          rawDate: (h.checkup_date || '').split('T')[0],
          type: mappedType,
          details: [h.condition, h.treatment].filter(Boolean).join(' - ') || 'Routine examination',
          dose: h.treatment ? 'As prescribed' : '—',
          vet: h.vet_name || 'Farm Vet',
          nextDue: isExited ? '—' : ((h as any).next_due ? formatDateDisplay((h as any).next_due) : '—'),
        });
      });

    // From Vaccination Events (strictly respect enrolled goat_ids/individual_statuses and stop at Sale/Death)
    (vaccinationEvents || []).forEach(v => {
      const explicitIds = Array.isArray(v.goat_ids) ? v.goat_ids : [];
      const indStatusKeys = v.individual_statuses ? Object.keys(v.individual_statuses) : [];
      const inExplicitIds = explicitIds.some(gid => normalizeTag(gid) === tag || gid === id);
      const matchedStatusKey = indStatusKeys.find(k => normalizeTag(k) === tag || k === id);

      let isTargetMatch = false;
      if (explicitIds.length > 0 || indStatusKeys.length > 0) {
        // Explicit animal enrollment exists: only match if this animal is actually in the list
        isTargetMatch = inExplicitIds || Boolean(matchedStatusKey);
      } else {
        // Legacy event without explicit animal IDs: match by scope/group
        const evtGroup = (v.target_group || '').replace(/^GROUP\s*/i, '').trim().toUpperCase();
        const goatGroup = (currentGoat.group || '').replace(/^GROUP\s*/i, '').trim().toUpperCase();
        if (v.scope === 'all' || v.target_group === 'All') {
          isTargetMatch = true;
        } else if (v.scope === 'group' && evtGroup && goatGroup) {
          isTargetMatch = evtGroup === goatGroup;
        } else if (v.scope === 'bucks') {
          isTargetMatch = currentGoat.gender === 'Male';
        } else if (v.scope === 'breeding_does') {
          isTargetMatch = currentGoat.gender === 'Female';
        } else if (v.scope === 'kids') {
          isTargetMatch = isYoungKid;
        }
      }

      if (!isTargetMatch) return;

      const vDateStr = (v.administration_date || v.date || '').split('T')[0];

      // Exclude events dated before the animal was born
      if (dobDateStr && vDateStr && vDateStr < dobDateStr) return;

      // Stop all scheduled, overdue, or post-exit vaccinations for Sold / Dead animals
      if (isExited) {
        if (v.status !== 'Completed') return;
        if (matchedStatusKey && v.individual_statuses?.[matchedStatusKey] !== 'Administered') return;
        if (effectiveExitDateStr && vDateStr && vDateStr > effectiveExitDateStr) return;
        if (!effectiveExitDateStr && explicitIds.length === 0 && indStatusKeys.length === 0) return;
      }

      list.push({
        no: 0,
        id: v.id,
        date: formatDateDisplay(v.administration_date || v.date),
        rawDate: vDateStr,
        type: 'Vaccination',
        details: v.vaccine_name || 'Vaccination Event',
        dose: v.dose || '—',
        vet: v.administrator || 'Veterinary Officer',
        nextDue: isExited
          ? '—'
          : ((v as any).expiry_date ? formatDateDisplay((v as any).expiry_date) : ((v as any).next_due ? formatDateDisplay((v as any).next_due) : '—')),
      });
    });

    // From Quarantine if animal was under quarantine
    if (currentGoat.quarantine_start_date) {
      list.push({
        no: 0,
        id: `quar-${currentGoat.id}`,
        date: formatDateDisplay(currentGoat.quarantine_start_date),
        rawDate: currentGoat.quarantine_start_date.split('T')[0],
        type: 'Quarantine',
        details: currentGoat.quarantine_reason || 'Biosecurity quarantine protocol',
        dose: 'Daily monitoring',
        vet: 'Farm Health Officer',
        nextDue: isExited ? '—' : formatDateDisplay(currentGoat.quarantine_end_date),
      });
    }

    return list
      .sort((a, b) => new Date(b.rawDate || b.date).getTime() - new Date(a.rawDate || a.date).getTime())
      .map((item, idx) => ({ ...item, no: idx + 1 }));
  }, [currentGoat, health, vaccinationEvents, isDeadOrDeceased, isSold, effectiveExitDateStr, isYoungKid]);

  // Breeding records for this goat
  const goatBreedingRecords = useMemo(() => {
    if (!currentGoat) return [];
    const tag = normalizeTag(currentGoat.tag_number);
    const id = currentGoat.id;

    return breeding
      .filter(b => {
        const fTag = normalizeTag(b.female_id);
        const mTag = normalizeTag(b.male_id);
        return (fTag && fTag === tag) || (mTag && mTag === tag) || b.female_id === id || b.male_id === id;
      })
      .map((b, idx) => {
        const isThisFemale = normalizeTag(b.female_id) === tag || b.female_id === id;
        const partnerTag = isThisFemale ? b.male_id : b.female_id;

        let stage: 'Pre-breeding' | 'Mated' | 'Pregnant' | 'Kidded' | 'Failed' = 'Mated';
        if (b.status === 'Delivered') stage = 'Kidded';
        else if (b.status === 'Failed') stage = 'Failed';
        else if (b.actual_birth_date) stage = 'Kidded';
        else if ((b.status as string) === 'Pregnant' || currentGoat.status === 'Pregnant') stage = 'Pregnant';

        let details = b.notes || 'Service recorded';
        if (b.kids_born && Number(b.kids_born) > 0) {
          details = `Delivered ${b.kids_born} kid(s)`;
        }

        return {
          no: idx + 1,
          id: b.id,
          date: formatDateDisplay(b.mating_date),
          stage,
          partnerTag: partnerTag || '—',
          details,
          expectedKidding: formatDateDisplay(b.expected_birth),
        };
      });
  }, [currentGoat, breeding]);

  // All kids & offspring linked to this animal
  const allOffspringList = useMemo(() => {
    if (!currentGoat) return [];
    const tag = normalizeTag(currentGoat.tag_number);
    const id = currentGoat.id;
    const seenTags = new Set<string>();
    const list: Array<{
      no: number;
      id: string;
      date: string;
      kidTag: string;
      sex: string;
      birthWeight: string;
      status: string;
    }> = [];

    // 1. From Kid Nursery (kidGrowthRecords)
    (kidGrowthRecords || []).forEach(k => {
      const dTag = normalizeTag(k.dam_tag);
      const sTag = normalizeTag(k.sire_tag);
      const isDamMatch = Boolean(dTag && dTag === tag);
      const isSireMatch = Boolean(sTag && sTag === tag);
      const isIdMatch = k.dam_tag === id || k.sire_tag === id;

      if (isDamMatch || isSireMatch || isIdMatch) {
        const cleanKTag = normalizeTag(k.kid_tag);
        if (cleanKTag && !seenTags.has(cleanKTag)) {
          seenTags.add(cleanKTag);
          list.push({
            no: 0,
            id: k.id,
            date: formatDateDisplay(k.dob),
            kidTag: k.kid_tag.replace(/^#+/, ''),
            sex: k.gender || '—',
            birthWeight: k.birth_weight_kg ? `${k.birth_weight_kg} kg` : '—',
            status: k.status || 'Nursery',
          });
        }
      }
    });

    // 2. From Main Herd (goats)
    (goats || []).forEach(g => {
      if (g.id === id || normalizeTag(g.tag_number) === tag) return;
      const dTag = normalizeTag(g.dam_tag);
      const sTag = normalizeTag(g.sire_tag);
      const isDamMatch = Boolean(dTag && dTag === tag);
      const isSireMatch = Boolean(sTag && sTag === tag);
      const isIdMatch = g.dam_tag === id || g.sire_tag === id;

      if (isDamMatch || isSireMatch || isIdMatch) {
        const cleanGTag = normalizeTag(g.tag_number);
        if (cleanGTag && !seenTags.has(cleanGTag)) {
          seenTags.add(cleanGTag);
          list.push({
            no: 0,
            id: g.id,
            date: formatDateDisplay(g.dob),
            kidTag: g.tag_number.replace(/^#+/, ''),
            sex: g.gender || '—',
            birthWeight: g.weight_kg ? `${g.weight_kg} kg` : '—',
            status: g.status || 'Active',
          });
        }
      }
    });

    // 3. From Breeding registered_kids
    (breeding || []).forEach(b => {
      const fTag = normalizeTag(b.female_id);
      const mTag = normalizeTag(b.male_id);
      if (fTag === tag || mTag === tag || b.female_id === id || b.male_id === id) {
        if (Array.isArray(b.registered_kids)) {
          b.registered_kids.forEach((rk: any) => {
            const rawTag = typeof rk === 'string' ? rk : rk?.tag || rk?.kid_tag;
            const cleanRkTag = normalizeTag(rawTag);
            if (cleanRkTag && !seenTags.has(cleanRkTag)) {
              seenTags.add(cleanRkTag);
              list.push({
                no: 0,
                id: typeof rk === 'object' && rk.id ? rk.id : `breed-kid-${cleanRkTag}`,
                date: formatDateDisplay(b.actual_birth_date || b.expected_birth),
                kidTag: (rawTag || '').replace(/^#+/, ''),
                sex: typeof rk === 'object' && rk.gender ? rk.gender : '—',
                birthWeight: typeof rk === 'object' && (rk.birthWeight || rk.weight) ? `${rk.birthWeight || rk.weight} kg` : '—',
                status: 'Delivered',
              });
            }
          });
        }
      }
    });

    return list.map((item, idx) => ({ ...item, no: idx + 1 }));
  }, [currentGoat, kidGrowthRecords, goats, breeding]);

  // Milk yield records (for female goats)
  const goatMilkRecords = useMemo(() => {
    if (!currentGoat || currentGoat.gender !== 'Female') return [];
    const tag = normalizeTag(currentGoat.tag_number);
    const id = currentGoat.id;
    return milk
      .filter(m => {
        const mTag = normalizeTag(m.goat_id);
        return (mTag && mTag === tag) || m.goat_id === id;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .map((m, idx) => ({
        no: idx + 1,
        date: formatDateDisplay(m.date),
        morning: `${m.morning_liters} L`,
        evening: `${m.evening_liters} L`,
        total: `${m.total_liters || (m.morning_liters + m.evening_liters)} L`,
        recordedBy: 'Farm Dairy',
      }));
  }, [currentGoat, milk]);

  if (!isOpen || !currentGoat) return null;

  // Handler for Direct PDF Export matching image_67feab13.png
  const handleDownloadPDF = async () => {
    try {
      setIsExportingPDF(true);
      await exportGoatInformationPDF({
        goat: currentGoat,
        weightRecords: weightRecordHistory,
        healthRecords: goatHealthRecords.map(h => ({
          no: h.no,
          date: h.date,
          type: h.type,
          details: h.details,
          dose: h.dose,
          vet: h.vet,
          nextDue: h.nextDue,
        })),
        breedingRecords: goatBreedingRecords.map(b => ({
          no: b.no,
          date: b.date,
          stage: b.stage,
          partnerTag: b.partnerTag,
          details: b.details,
          expectedKidding: b.expectedKidding,
        })),
        kidsBorn: allOffspringList.map(k => ({
          no: k.no,
          date: k.date,
          kidTag: k.kidTag,
          sex: k.sex,
          birthWeight: k.birthWeight,
          status: k.status,
        })),
        saleRecord: goatSaleRecord
          ? {
              date: formatDateDisplay(goatSaleRecord.sale_date),
              buyer: goatSaleRecord.buyer_name,
              price: formatCurrency(goatSaleRecord.price),
              weight: currentGoat.weight_kg ? `${currentGoat.weight_kg} kg` : undefined,
              notes: goatSaleRecord.profit_loss !== undefined
                ? `Profit/Loss: ${goatSaleRecord.profit_loss >= 0 ? '+' : ''}${formatCurrency(goatSaleRecord.profit_loss)}`
                : 'Completed farm sale',
            }
          : null,
        mortalityRecord: goatMortalityRecord
          ? {
              date: formatDateDisplay(goatMortalityRecord.death_date),
              cause: goatMortalityRecord.death_cause,
              ageAtDeath: goatMortalityRecord.death_age || calculateAge(currentGoat.dob),
              weight: goatMortalityRecord.death_weight_kg ? `${goatMortalityRecord.death_weight_kg} kg` : undefined,
              vet: goatMortalityRecord.death_examiner || goatMortalityRecord.attended_by || undefined,
              notes: goatMortalityRecord.post_mortem_notes || goatMortalityRecord.death_notes || undefined,
            }
          : null,
        milkRecords: goatMilkRecords,
        farmName: user?.farm_name || 'Lula Farm',
        userEmail: user?.email || 'farmlula7@gmail.com',
        farmLocation: user?.location || 'Sidindi, Kenya',
        farmLogo: user?.logo_url || '/images/nav/profile.jpg',
        exportDateStr: todayFormatted,
      });
    } finally {
      setIsExportingPDF(false);
    }
  };

  const handleQuickFlushingEnroll = async () => {
    if (!currentGoat || !isFlushingEligible) return;
    try {
      await addDoeFlushingRecord({
        doe_tag: currentGoat.tag_number,
        start_date: todayStr,
        end_date: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        feeding_program: 'High-protein alfalfa + 300g concentrate/day',
        body_condition: 'Good',
        status: 'Ongoing',
        notes: 'Enrolled by Owner from dossier',
      });
      await logActivity(`Enrolled Doe #${currentGoat.tag_number.replace(/^#+/, '')} into Flushing`, 'Breeding', 'Owner quick enrollment');
      showToast(`Doe #${currentGoat.tag_number.replace(/^#+/, '')} enrolled into flushing`, 'success');
    } catch {
      showToast('Failed to enroll doe into flushing', 'error');
    }
  };

  const handleQuickBuckPrepEnroll = async () => {
    if (!currentGoat || !isBuckConditioningEligible) return;
    try {
      await addBuckConditioningRecord({
        buck_tag: currentGoat.tag_number,
        start_date: todayStr,
        end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        body_condition: 'Good',
        health_status: 'Healthy',
        breeding_readiness: 'Conditioning',
        notes: 'Enrolled by Owner from dossier',
      });
      await logActivity(`Enrolled Buck #${currentGoat.tag_number.replace(/^#+/, '')} into Conditioning`, 'Breeding', 'Owner quick enrollment');
      showToast(`Buck #${currentGoat.tag_number.replace(/^#+/, '')} enrolled into conditioning`, 'success');
    } catch {
      showToast('Failed to enroll buck into conditioning', 'error');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Status badge styling helper for HEALTH RECORDS
  const renderHealthTypeBadge = (type: string) => {
    switch (type) {
      case 'Quarantine':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#fef3c7] text-[#92400e] border border-[#fde68a]">
            Quarantine
          </span>
        );
      case 'Vaccination':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#dbeafe] text-[#1e40af] border border-[#bfdbfe]">
            Vaccination
          </span>
        );
      case 'Health check':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#d1fae5] text-[#065f46] border border-[#a7f3d0]">
            Health check
          </span>
        );
      case 'Treatment':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ffe4e6] text-[#9f1239] border border-[#fecdd3]">
            Treatment
          </span>
        );
      case 'Deworming':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#f3e8ff] text-[#6b21a8] border border-[#e9d5ff]">
            Deworming
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700">
            {type}
          </span>
        );
    }
  };

  // Status badge styling helper for BREEDING RECORDS
  const renderBreedingStageBadge = (stage: string) => {
    switch (stage) {
      case 'Pre-breeding':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ede9fe] text-[#5b21b6] border border-[#ddd6fe]">
            Pre-breeding
          </span>
        );
      case 'Mated':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#dbeafe] text-[#1e40af] border border-[#bfdbfe]">
            Mated
          </span>
        );
      case 'Pregnant':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ccfbf1] text-[#115e59] border border-[#99f6e4]">
            Pregnant
          </span>
        );
      case 'Kidded':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#dcfce7] text-[#166534] border border-[#bbf7d0]">
            Kidded
          </span>
        );
      case 'Failed':
        return (
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ffe4e6] text-[#9f1239] border border-[#fecdd3]">
            Failed
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700">
            {stage}
          </span>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[94vh] flex flex-col bg-white rounded-2xl shadow-2xl border border-emerald-300/80 overflow-hidden text-slate-800 animate-in zoom-in-95 duration-150"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Control Bar with Quick Actions */}
        <div className="px-4 sm:px-6 py-2.5 bg-emerald-50/85 border-b border-emerald-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-mono font-bold text-sm text-emerald-950 bg-white px-2.5 py-1 rounded-md border border-emerald-300 shadow-2xs">
              #{currentGoat.tag_number}
            </span>
            {currentGoat.name && (
              <span className="text-xs font-semibold text-emerald-900 hidden sm:inline">
                {currentGoat.name}
              </span>
            )}
            <span className="text-xs text-emerald-800/80 font-medium">
              ({currentGoat.breed} • {isYoungKid ? 'Kid' : currentGoat.gender})
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {onViewPedigree && (
              <button
                type="button"
                onClick={() => onViewPedigree(currentGoat)}
                className="px-2.5 py-1 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-xs font-semibold text-emerald-900 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                title="View pedigree tree"
              >
                <GitFork className="w-3.5 h-3.5 text-emerald-600" />
                <span className="hidden sm:inline">Pedigree</span>
              </button>
            )}

            {onEditGoat && isAliveOnFarm && (
              <button
                type="button"
                onClick={() => onEditGoat(currentGoat)}
                className="px-2.5 py-1 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-xs font-semibold text-emerald-900 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                title="Edit goat record"
              >
                <Edit2 className="w-3.5 h-3.5 text-emerald-700" />
                <span className="hidden sm:inline">Edit</span>
              </button>
            )}

            <button
              type="button"
              disabled={isExportingPDF}
              onClick={handleDownloadPDF}
              className="px-2.5 py-1 rounded-lg bg-[#0e382c] hover:bg-[#13493a] disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
              title="Directly download official PDF dossier"
            >
              <Download className={`w-3.5 h-3.5 ${isExportingPDF ? 'animate-bounce' : ''}`} />
              <span>{isExportingPDF ? 'Downloading...' : 'Download PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="p-1.5 px-2 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-xs font-semibold text-emerald-900 flex items-center gap-1 transition-colors cursor-pointer shadow-2xs"
              title="Print document"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-700" />
              <span className="hidden md:inline">Print</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-emerald-700 hover:text-emerald-950 hover:bg-emerald-200/60 rounded-lg transition-colors cursor-pointer ml-1"
              title="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Document Body matching image_67feab13.png */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-7 md:p-8 space-y-6 bg-white print:p-0">
          {/* Document Header */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              {/* Left: Lula Farm Logo & Farm Contact */}
              <div className="flex items-center gap-3">
                <div className="w-13 h-13 rounded-xl border border-slate-300 bg-white flex items-center justify-center overflow-hidden shadow-2xs shrink-0 p-1">
                  <img
                    src={user?.logo_url || '/lula-goat.png'}
                    alt="Lula Farm"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div>
                  <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
                    Lula Farm
                  </h1>
                  <p className="text-xs font-semibold text-teal-700 leading-tight">
                    farmlula7@gmail.com
                  </p>
                  <p className="text-xs text-slate-500 leading-tight">
                    Sidindi, Kenya
                  </p>
                </div>
              </div>

              {/* Right: GOAT INFORMATION & Date */}
              <div className="sm:text-right">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-wider">
                  GOAT INFORMATION
                </h2>
                <p className="text-xs text-slate-600 font-medium">
                  Date: <span className="font-semibold text-slate-900">{todayFormatted}</span>
                </p>
              </div>
            </div>

            {/* Deep Green Dividing Bar (#0e382c) */}
            <div className="h-[2px] bg-[#0e382c] w-full mt-3.5 mb-5" />
          </div>

          {/* SECTION 1: IDENTITY (No Photo ID Box) */}
          <div className="space-y-2">
            <div className="text-xs sm:text-sm font-bold text-[#0e382c] tracking-wider flex items-center gap-1.5">
              <span className="w-1 h-3.5 bg-[#0e382c] inline-block rounded-xs"></span>
              IDENTITY
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full text-xs border-collapse border border-slate-300">
                  <tbody>
                    {/* Row 1 */}
                    <tr className="border-b border-slate-300">
                      <td className="bg-slate-50/80 font-bold text-slate-700 px-3 py-2 border-r border-slate-300 w-28">
                        Ear tag
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 font-mono font-bold text-slate-900">
                        {currentGoat.tag_number}
                      </td>
                      <td className="bg-slate-50/80 font-bold text-slate-700 px-3 py-2 border-r border-slate-300 w-28">
                        Group
                      </td>
                      <td className="px-3 py-2 font-semibold text-emerald-800">
                        {currentGoat.group || '—'}
                      </td>
                    </tr>

                    {/* Row 2 */}
                    <tr className="border-b border-slate-300">
                      <td className="bg-slate-50/80 font-bold text-slate-700 px-3 py-2 border-r border-slate-300">
                        Breed
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 font-medium text-slate-800">
                        {currentGoat.breed}
                      </td>
                      <td className="bg-slate-50/80 font-bold text-slate-700 px-3 py-2 border-r border-slate-300">
                        Gender
                      </td>
                      <td className="px-3 py-2 font-semibold">
                        <span
                          className={
                            currentGoat.gender === 'Female'
                              ? 'text-rose-600'
                              : 'text-blue-600'
                          }
                        >
                          {currentGoat.gender}
                        </span>
                      </td>
                    </tr>

                    {/* Row 3 */}
                    <tr className="border-b border-slate-300">
                      <td className="bg-slate-50/80 font-bold text-slate-700 px-3 py-2 border-r border-slate-300">
                        Date of birth
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 font-mono text-slate-800">
                        {formatDateDisplay(currentGoat.dob)}
                      </td>
                      <td className="bg-slate-50/80 font-bold text-slate-700 px-3 py-2 border-r border-slate-300">
                        Age
                      </td>
                      <td className="px-3 py-2 text-slate-800">
                        {calculateAge(currentGoat.dob)}
                      </td>
                    </tr>

                    {/* Row 4 */}
                    <tr className="border-b border-slate-300">
                      <td className="bg-slate-50/80 font-bold text-slate-700 px-3 py-2 border-r border-slate-300">
                        Status
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            displayAnimalStatus === 'Active'
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : displayAnimalStatus === 'Quarantine'
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : displayAnimalStatus === 'Pregnant'
                              ? 'bg-teal-100 text-teal-800 border border-teal-300'
                              : displayAnimalStatus === 'Sold'
                              ? 'bg-blue-100 text-blue-800 border border-blue-300'
                              : displayAnimalStatus === 'Dead' || displayAnimalStatus === 'Deceased'
                              ? 'bg-rose-100 text-rose-800 border border-rose-300'
                              : 'bg-slate-100 text-slate-800 border border-slate-300'
                          }`}
                        >
                          {displayAnimalStatus}
                        </span>
                      </td>
                      <td className="bg-slate-50/80 font-bold text-slate-700 px-3 py-2 border-r border-slate-300">
                        Origin
                      </td>
                      <td className="px-3 py-2 text-slate-800">
                        {currentGoat.seller_name || (currentGoat.dam_tag || currentGoat.sire_tag ? 'Born on farm' : '—')}
                      </td>
                    </tr>

                    {/* Row 5 */}
                    <tr>
                      <td className="bg-slate-50/80 font-bold text-slate-700 px-3 py-2 border-r border-slate-300">
                        Dam
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 font-mono">
                        {currentGoat.dam_tag ? (
                          <button
                            type="button"
                            onClick={() => onSelectGoatByTag && onSelectGoatByTag(currentGoat.dam_tag!)}
                            className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>{currentGoat.dam_tag}</span>
                            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                          </button>
                        ) : (
                          <span className="text-slate-400 italic">—</span>
                        )}
                      </td>
                      <td className="bg-slate-50/80 font-bold text-slate-700 px-3 py-2 border-r border-slate-300">
                        Sire
                      </td>
                      <td className="px-3 py-2 font-mono">
                        {currentGoat.sire_tag ? (
                          <button
                            type="button"
                            onClick={() => onSelectGoatByTag && onSelectGoatByTag(currentGoat.sire_tag!)}
                            className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>{currentGoat.sire_tag}</span>
                            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                          </button>
                        ) : (
                          <span className="text-slate-400 italic">—</span>
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
          </div>

          {/* CONDITIONAL SECTION: SALE RECORD (if goat was sold) */}
          {(goatSaleRecord || currentGoat.status === 'Sold') && (
            <div className="space-y-2">
              <div className="text-xs sm:text-sm font-bold text-[#0e382c] tracking-wider flex items-center gap-1.5">
                <span className="w-1 h-3.5 bg-[#0e382c] inline-block rounded-xs"></span>
                SALE RECORD
              </div>
              <div className="md:hidden print:hidden p-3 rounded-xl border border-slate-300 bg-white text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">{goatSaleRecord?.buyer_name || '—'}</span>
                  <span className="font-bold text-emerald-700">{goatSaleRecord ? formatCurrency(goatSaleRecord.price) : '—'}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                  <span>{goatSaleRecord ? formatDateDisplay(goatSaleRecord.sale_date) : '—'}</span>
                  <span>{currentGoat.weight_kg ? `${currentGoat.weight_kg} kg` : '—'}</span>
                </div>
                <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-100">
                  {goatSaleRecord?.profit_loss !== undefined
                    ? `Profit/Loss: ${goatSaleRecord.profit_loss >= 0 ? '+' : ''}${formatCurrency(goatSaleRecord.profit_loss)}`
                    : 'Completed farm sale'}
                </div>
              </div>
              <div className="hidden md:block print:block overflow-x-auto max-h-72 overflow-y-auto print:max-h-none print:overflow-visible">
                <table className="w-full text-xs border-collapse border border-slate-300">
                  <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">SALE DATE</th>
                      <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">BUYER NAME</th>
                      <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">SALE PRICE</th>
                      <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">SALE WEIGHT</th>
                      <th className="px-3 py-2 text-left font-bold text-white">NOTES / RECEIPT</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    <tr className="border-b border-slate-300 bg-white">
                      <td className="px-3 py-2 border-r border-slate-300 font-mono">
                        {goatSaleRecord ? formatDateDisplay(goatSaleRecord.sale_date) : '—'}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 font-bold text-slate-800">
                        {goatSaleRecord?.buyer_name || '—'}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 font-bold text-emerald-700">
                        {goatSaleRecord ? formatCurrency(goatSaleRecord.price) : '—'}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300">
                        {currentGoat.weight_kg ? `${currentGoat.weight_kg} kg` : '—'}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {goatSaleRecord?.profit_loss !== undefined
                          ? `Profit/Loss: ${goatSaleRecord.profit_loss >= 0 ? '+' : ''}${formatCurrency(goatSaleRecord.profit_loss)}`
                          : 'Completed farm sale'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CONDITIONAL SECTION: MORTALITY RECORD (if deceased) */}
          {(goatMortalityRecord || currentGoat.status === 'Dead' || currentGoat.status === 'Deceased') && (
            <div className="space-y-2">
              <div className="text-xs sm:text-sm font-bold text-[#0e382c] tracking-wider flex items-center gap-1.5">
                <span className="w-1 h-3.5 bg-[#0e382c] inline-block rounded-xs"></span>
                MORTALITY RECORD
              </div>
              <div className="md:hidden print:hidden p-3 rounded-xl border border-slate-300 bg-white text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-rose-700">{goatMortalityRecord?.death_cause || currentGoat.death_cause || 'Bloat / Acidosis'}</span>
                  <span className="font-mono text-[11px] text-slate-500">{formatDateDisplay(goatMortalityRecord?.death_date || currentGoat.death_date)}</span>
                </div>
                <div className="text-[11px] text-slate-600">
                  Age: {goatMortalityRecord?.death_age || calculateAge(currentGoat.dob)} · Wt: {goatMortalityRecord?.death_weight_kg ? `${goatMortalityRecord.death_weight_kg} kg` : '—'} · Vet: {goatMortalityRecord?.death_examiner || goatMortalityRecord?.attended_by || 'Norbert'}
                </div>
                <div className="text-slate-700 pt-1 border-t border-slate-100">
                  {goatMortalityRecord?.post_mortem_notes || goatMortalityRecord?.death_notes || currentGoat.death_sighting_notes || 'Confirmed post-mortem inspection completed.'}
                </div>
              </div>
              <div className="hidden md:block print:block overflow-x-auto max-h-72 overflow-y-auto print:max-h-none print:overflow-visible">
                <table className="w-full text-xs border-collapse border border-slate-300">
                  <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">DEATH DATE</th>
                      <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">CAUSE OF DEATH</th>
                      <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">AGE AT DEATH</th>
                      <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">DEATH WEIGHT</th>
                      <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">ATTENDING VET</th>
                      <th className="px-3 py-2 text-left font-bold text-white">POST-MORTEM NOTES</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    <tr className="border-b border-slate-300 bg-white">
                      <td className="px-3 py-2 border-r border-slate-300 font-mono">
                        {formatDateDisplay(goatMortalityRecord?.death_date || currentGoat.death_date)}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 font-bold text-rose-700">
                        {goatMortalityRecord?.death_cause || currentGoat.death_cause || 'Bloat / Acidosis'}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300">
                        {goatMortalityRecord?.death_age || calculateAge(currentGoat.dob)}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300">
                        {goatMortalityRecord?.death_weight_kg ? `${goatMortalityRecord.death_weight_kg} kg` : '—'}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 font-medium">
                        {goatMortalityRecord?.death_examiner || goatMortalityRecord?.attended_by || 'Norbert'}
                      </td>
                      <td className="px-3 py-2 text-slate-700 leading-relaxed">
                        {goatMortalityRecord?.post_mortem_notes || goatMortalityRecord?.death_notes || currentGoat.death_sighting_notes || 'Confirmed post-mortem inspection completed.'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTION 2: WEIGHT RECORD & AGE PERFORMANCE */}
          {(weightRecordHistory.length > 0 || isAliveOnFarm) && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs sm:text-sm font-bold text-[#0e382c] tracking-wider flex items-center gap-1.5">
                <span className="w-1 h-3.5 bg-[#0e382c] inline-block rounded-xs"></span>
                WEIGHT RECORD &amp; AGE PERFORMANCE
              </div>

              {isAliveOnFarm && (
                <button
                  type="button"
                  onClick={() => setShowAddWeightInput(!showAddWeightInput)}
                  className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showAddWeightInput ? 'Cancel' : 'Log New Weight'}</span>
                </button>
              )}
            </div>

            {/* Quick Inline Weight Log Form: recording adds to list, expands it, and appears LAST */}
            {isAliveOnFarm && showAddWeightInput && (
              <form
                onSubmit={handleSaveInlineWeight}
                className="p-3 bg-emerald-50/70 border border-emerald-300 rounded-xl flex flex-wrap items-center gap-3 animate-in fade-in slide-in-from-top-1 duration-150"
              >
                <div className="flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="text-xs font-bold text-emerald-900">New Weigh-in:</span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <label className="text-xs text-slate-600 font-medium">
                    Date:
                    <input
                      type="date"
                      value={newWeightDate}
                      onChange={e => setNewWeightDate(e.target.value)}
                      className="ml-1.5 px-2 py-1 bg-white border border-slate-300 rounded-md text-xs font-mono"
                      required
                    />
                  </label>

                  <label className="text-xs text-slate-600 font-medium">
                    Weight (kg):
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      placeholder="e.g. 28.5"
                      value={newWeightVal}
                      onChange={e => setNewWeightVal(e.target.value)}
                      className="ml-1.5 w-24 px-2 py-1 bg-white border border-slate-300 rounded-md text-xs font-bold font-mono"
                      required
                      autoFocus
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={isSavingWeight || !newWeightVal}
                    className="px-3 py-1 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isSavingWeight ? 'Saving...' : 'Save & Calculate'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Weight-for-Age Growth Trajectory Line Graph & Table (Only when logs exist) */}
            {weightRecordHistory.length > 0 && (
              <>
                <div className="bg-emerald-50/35 border border-emerald-200 rounded-xl p-3 sm:p-4 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200/80 pb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                        <TrendingUp className="w-4 h-4" />
                      </div>
                      <h3 className="text-xs sm:text-sm font-bold text-[#0F241D] leading-tight">
                        Weight-for-Age Growth Curve ({currentGoat.breed || 'Galla'})
                      </h3>
                    </div>

                    {/* Performance Summary Badges */}
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-white border border-emerald-200 font-semibold text-slate-800 shadow-2xs">
                        Current: <strong className="text-emerald-800 font-mono">{weightMetrics.latestWeight} kg</strong>
                      </span>
                      {weightRecordHistory.length > 1 && (
                        <>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 font-semibold text-emerald-800 shadow-2xs">
                            Gain: <strong>{weightMetrics.totalGainKg >= 0 ? `+${weightMetrics.totalGainKg}` : weightMetrics.totalGainKg} kg</strong>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200 font-semibold text-teal-800 shadow-2xs">
                            ADG: <strong>{weightMetrics.overallADG >= 0 ? `+${weightMetrics.overallADG}` : weightMetrics.overallADG} g/d</strong>
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Recharts Line Graph */}
                  <div className="h-48 sm:h-52 w-full pt-1">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={weightAgeChartData}
                        margin={{ top: 8, right: 16, left: -14, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#d1fae5" vertical={false} />
                        <XAxis
                          dataKey="shortLabel"
                          tick={{ fontSize: 10, fill: '#4b6358' }}
                          tickLine={false}
                          axisLine={{ stroke: '#a7f3d0' }}
                        />
                        <YAxis
                          unit="kg"
                          tick={{ fontSize: 10, fill: '#4b6358' }}
                          tickLine={false}
                          axisLine={{ stroke: '#a7f3d0' }}
                          domain={['auto', 'auto']}
                        />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length) return null;
                            const d = payload[0].payload;
                            return (
                              <div className="bg-[#03261E] text-white rounded-lg p-2.5 shadow-xl text-xs space-y-1 z-50 border border-[#0B6B50]">
                                <div className="font-bold text-emerald-50 border-b border-emerald-800/80 pb-1 flex items-center justify-between gap-3">
                                  <span>{d.label}</span>
                                  <span className="text-[10px] text-emerald-300 font-mono">{d.rawDate}</span>
                                </div>
                                <div className="pt-1 space-y-0.5">
                                  <p className="text-emerald-300 font-bold flex items-center justify-between gap-4">
                                    <span>Measured Weight:</span>
                                    <span>{d.weight} kg</span>
                                  </p>
                                  {d.change !== '—' && (
                                    <p className="text-emerald-100/90 flex items-center justify-between gap-4">
                                      <span>Gain / Change:</span>
                                      <span className="font-semibold text-white">{d.change}</span>
                                    </p>
                                  )}
                                  {d.dailyGain !== '—' && (
                                    <p className="text-emerald-100/90 flex items-center justify-between gap-4">
                                      <span>Daily Gain (ADG):</span>
                                      <span className="font-semibold text-teal-300">{d.dailyGain}</span>
                                    </p>
                                  )}
                                  <p className="text-emerald-300/80 text-[10px] flex items-center justify-between gap-4 pt-1 border-t border-emerald-800/80">
                                    <span>Breed Target:</span>
                                    <span>{d.targetWeight} kg</span>
                                  </p>
                                </div>
                              </div>
                            );
                          }}
                        />
                        <Legend
                          verticalAlign="top"
                          height={24}
                          formatter={(val) => (
                            <span className="text-[11px] font-medium text-slate-600 mr-2">
                              {val}
                            </span>
                          )}
                        />
                        <Line
                          type="monotone"
                          dataKey="weight"
                          name="Measured Weight (kg)"
                          stroke="#059669"
                          strokeWidth={2.5}
                          dot={{ r: 4.5, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
                          activeDot={{ r: 6.5, fill: '#047857', stroke: '#ffffff', strokeWidth: 2 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="targetWeight"
                          name="Standard Breed Target (kg)"
                          stroke="#94a3b8"
                          strokeWidth={1.5}
                          strokeDasharray="4 4"
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Factual Weight Record Table: ordered chronologically with actual entries only */}
                <div className="md:hidden print:hidden space-y-2">
                  {weightRecordHistory.map(rec => (
                    <div key={rec.no} className="p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-slate-600">#{rec.no} · {rec.date}</span>
                        <span className="font-bold text-slate-900">{rec.weight}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                        <span className="text-slate-700">Change: <strong>{rec.change || '—'}</strong></span>
                        <span className="font-semibold text-emerald-700">{rec.dailyGain || '—'}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block print:block overflow-x-auto max-h-72 overflow-y-auto print:max-h-none print:overflow-visible border border-slate-300">
                  <table className="w-full text-xs border-collapse">
                    <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold text-[11px] uppercase tracking-wider">
                      <tr>
                        <th className="px-3 py-2 text-center w-12 border-r border-[#0B5643] font-bold text-white">NO</th>
                        <th className="px-3 py-2 text-left w-36 border-r border-[#0B5643] font-bold text-white">DATE</th>
                        <th className="px-3 py-2 text-left w-48 border-r border-[#0B5643] font-bold text-white">WEIGHT (KG)</th>
                        <th className="px-3 py-2 text-left w-48 border-r border-[#0B5643] font-bold text-white">CHANGE (KG)</th>
                        <th className="px-3 py-2 text-left font-bold text-white">DAILY GAIN (G)</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {weightRecordHistory.map((rec, idx) => (
                        <tr key={rec.no} className={`border-b border-slate-300 ${idx % 2 === 1 ? 'bg-[#F4FBF8]' : 'bg-white'} hover:bg-emerald-50/50`}>
                          <td className="px-3 py-2 text-center border-r border-slate-300 font-medium text-slate-600">
                            {rec.no}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300 font-mono text-slate-800">
                            {rec.date}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300 font-bold text-slate-900">
                            {rec.weight}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300 font-semibold text-slate-800">
                            {rec.change}
                          </td>
                          <td className="px-3 py-2 font-semibold text-emerald-700">
                            {rec.dailyGain}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
          )}

          {/* SECTION 3: HEALTH RECORDS (Only shown when health records exist) */}
          {goatHealthRecords.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs sm:text-sm font-bold text-[#0e382c] tracking-wider flex items-center gap-1.5">
              <span className="w-1 h-3.5 bg-[#0e382c] inline-block rounded-xs"></span>
              HEALTH RECORDS
            </div>

            <div className="md:hidden print:hidden space-y-2">
              {goatHealthRecords.map(rec => (
                <div key={rec.no} className="p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-600">#{rec.no} · {rec.date}</span>
                    {renderHealthTypeBadge(rec.type)}
                  </div>
                  <div className="font-medium text-slate-800">{rec.details}</div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                    <span>Dose: {rec.dose || '—'} · Vet: {rec.vet || '—'}</span>
                    <span className="font-mono">{rec.nextDue || '—'}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block print:block overflow-x-auto max-h-72 overflow-y-auto print:max-h-none print:overflow-visible border border-slate-300">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="px-2.5 py-2 text-center w-10 border-r border-[#0B5643] font-bold text-white">NO</th>
                    <th className="px-3 py-2 text-left w-32 border-r border-[#0B5643] font-bold text-white">DATE</th>
                    <th className="px-3 py-2 text-left w-36 border-r border-[#0B5643] font-bold text-white">TYPE</th>
                    <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">DETAILS / MEDICINE</th>
                    <th className="px-3 py-2 text-left w-24 border-r border-[#0B5643] font-bold text-white">DOSE</th>
                    <th className="px-3 py-2 text-left w-28 border-r border-[#0B5643] font-bold text-white">VET</th>
                    <th className="px-3 py-2 text-left w-32 font-bold text-white">NEXT DUE / END</th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  {goatHealthRecords.map((rec, idx) => (
                    <tr key={rec.no} className={`border-b border-slate-300 ${idx % 2 === 1 ? 'bg-[#F4FBF8]' : 'bg-white'} hover:bg-emerald-50/50`}>
                      <td className="px-2.5 py-2 text-center border-r border-slate-300 font-medium text-slate-600">
                        {rec.no}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 font-mono text-slate-800">
                        {rec.date}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300">
                        {renderHealthTypeBadge(rec.type)}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 text-slate-800">
                        {rec.details}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 text-slate-600">
                        {rec.dose}
                      </td>
                      <td className="px-3 py-2 border-r border-slate-300 text-slate-700 font-medium">
                        {rec.vet}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-600">
                        {rec.nextDue}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          )}

          {/* SECTION 4: BREEDING RECORDS & KIDS BORN (Non-kids with records only) */}
          {!isYoungKid && (goatBreedingRecords.length > 0 || allOffspringList.length > 0) && (
          <div className="space-y-3">
            <div className="text-xs sm:text-sm font-bold text-[#0e382c] tracking-wider flex items-center gap-1.5">
              <span className="w-1 h-3.5 bg-[#0e382c] inline-block rounded-xs"></span>
              BREEDING RECORDS
            </div>

            {goatBreedingRecords.length > 0 && (
              <>
                <div className="md:hidden print:hidden space-y-2">
                  {goatBreedingRecords.map(rec => (
                    <div key={rec.no} className="p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-slate-600">#{rec.no} · {rec.date}</span>
                        {renderBreedingStageBadge(rec.stage)}
                      </div>
                      <div className="text-slate-800 font-medium">
                        Partner:{' '}
                        {rec.partnerTag !== '—' && onSelectGoatByTag ? (
                          <button type="button" onClick={() => onSelectGoatByTag(rec.partnerTag)} className="font-mono font-bold text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer">
                            <span>{rec.partnerTag}</span>
                            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                          </button>
                        ) : (
                          <span className="font-mono">{rec.partnerTag}</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                        <span>{rec.details || '—'}</span>
                        <span className="font-mono">Due: {rec.expectedKidding || '—'}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block print:block overflow-x-auto max-h-72 overflow-y-auto print:max-h-none print:overflow-visible border border-slate-300">
                  <table className="w-full text-xs border-collapse">
                    <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold text-[11px] uppercase tracking-wider">
                      <tr>
                        <th className="px-2.5 py-2 text-center w-10 border-r border-[#0B5643] font-bold text-white">NO</th>
                        <th className="px-3 py-2 text-left w-32 border-r border-[#0B5643] font-bold text-white">DATE</th>
                        <th className="px-3 py-2 text-left w-36 border-r border-[#0B5643] font-bold text-white">STAGE</th>
                        <th className="px-3 py-2 text-left w-36 border-r border-[#0B5643] font-bold text-white">PARTNER TAG</th>
                        <th className="px-3 py-2 text-left border-r border-[#0B5643] font-bold text-white">DETAILS / RESULT</th>
                        <th className="px-3 py-2 text-left w-40 font-bold text-white">EXPECTED KIDDING</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {goatBreedingRecords.map((rec, idx) => (
                        <tr key={rec.no} className={`border-b border-slate-300 ${idx % 2 === 1 ? 'bg-[#F4FBF8]' : 'bg-white'} hover:bg-emerald-50/50`}>
                          <td className="px-2.5 py-2 text-center border-r border-slate-300 font-medium text-slate-600">
                            {rec.no}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300 font-mono text-slate-800">
                            {rec.date}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300">
                            {renderBreedingStageBadge(rec.stage)}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300 font-mono font-bold text-slate-800">
                            {rec.partnerTag !== '—' && onSelectGoatByTag ? (
                              <button
                                type="button"
                                onClick={() => onSelectGoatByTag(rec.partnerTag)}
                                className="text-emerald-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>{rec.partnerTag}</span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                              </button>
                            ) : (
                              rec.partnerTag
                            )}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300 text-slate-800">
                            {rec.details}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-700">
                            {rec.expectedKidding}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Sub-Table: Kids born (only when adult has recorded offspring) */}
            {allOffspringList.length > 0 && (
              <div className="pt-1">
                <h4 className="text-xs font-semibold text-slate-700 mb-1.5">
                  Kids born
                </h4>
                <div className="md:hidden print:hidden space-y-2">
                  {allOffspringList.map(rec => (
                    <div key={rec.no} className="p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        {onSelectGoatByTag ? (
                          <button type="button" onClick={() => onSelectGoatByTag(rec.kidTag)} className="font-mono font-bold text-emerald-800 hover:underline inline-flex items-center gap-1 cursor-pointer">
                            <span>#{rec.kidTag}</span>
                            <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                          </button>
                        ) : (
                          <span className="font-mono font-bold text-emerald-800">#{rec.kidTag}</span>
                        )}
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">{rec.status}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>{rec.sex} · {rec.birthWeight}</span>
                        <span className="font-mono">{rec.date}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block print:block overflow-x-auto max-h-72 overflow-y-auto print:max-h-none print:overflow-visible border border-slate-300">
                  <table className="w-full text-xs border-collapse">
                    <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold text-[11px] uppercase tracking-wider">
                      <tr>
                        <th className="px-2.5 py-2 text-center w-10 border-r border-[#0B5643] font-bold text-white">NO</th>
                        <th className="px-3 py-2 text-left w-36 border-r border-[#0B5643] font-bold text-white">DATE</th>
                        <th className="px-3 py-2 text-left w-44 border-r border-[#0B5643] font-bold text-white">KID TAG</th>
                        <th className="px-3 py-2 text-left w-32 border-r border-[#0B5643] font-bold text-white">SEX</th>
                        <th className="px-3 py-2 text-left w-44 border-r border-[#0B5643] font-bold text-white">BIRTH WEIGHT</th>
                        <th className="px-3 py-2 text-left font-bold text-white">STATUS</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white">
                      {allOffspringList.map((rec, idx) => (
                        <tr key={rec.no} className={`border-b border-slate-300 ${idx % 2 === 1 ? 'bg-[#F4FBF8]' : 'bg-white'} hover:bg-emerald-50/50`}>
                          <td className="px-2.5 py-2 text-center border-r border-slate-300 font-medium text-slate-600">
                            {rec.no}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300 font-mono text-slate-800">
                            {rec.date}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300 font-mono font-bold text-emerald-800">
                            {onSelectGoatByTag ? (
                              <button
                                type="button"
                                onClick={() => onSelectGoatByTag(rec.kidTag)}
                                className="hover:underline inline-flex items-center gap-1 cursor-pointer"
                              >
                                <span>#{rec.kidTag}</span>
                                <ExternalLink className="w-2.5 h-2.5 opacity-60" />
                              </button>
                            ) : (
                              `#${rec.kidTag}`
                            )}
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300 font-medium">
                            <span
                              className={
                                rec.sex === 'Female'
                                  ? 'text-rose-600'
                                  : rec.sex === 'Male'
                                  ? 'text-blue-600'
                                  : 'text-slate-700'
                              }
                            >
                              {rec.sex}
                            </span>
                          </td>
                          <td className="px-3 py-2 border-r border-slate-300 font-mono text-slate-800">
                            {rec.birthWeight}
                          </td>
                          <td className="px-3 py-2">
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {rec.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
          )}

          {/* SECTION 5: MILK PRODUCTION RECORD (if adult doe has milk records) */}
          {!isYoungKid && currentGoat.gender === 'Female' && goatMilkRecords.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs sm:text-sm font-bold text-[#0e382c] tracking-wider flex items-center gap-1.5">
                <span className="w-1 h-3.5 bg-[#0e382c] inline-block rounded-xs"></span>
                MILK PRODUCTION RECORD
              </div>
              <div className="md:hidden print:hidden space-y-2">
                {goatMilkRecords.map(m => (
                  <div key={m.no} className="p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-slate-600">#{m.no} · {m.date}</span>
                      <span className="font-bold text-emerald-700">{m.total}</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>AM: {m.morning} · PM: {m.evening}</span>
                      <span>{m.recordedBy}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block print:block overflow-x-auto max-h-72 overflow-y-auto print:max-h-none print:overflow-visible border border-slate-300">
                <table className="w-full text-xs border-collapse">
                  <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="px-2.5 py-2 text-center w-10 border-r border-[#0B5643] font-bold text-white">NO</th>
                      <th className="px-3 py-2 text-left w-36 border-r border-[#0B5643] font-bold text-white">DATE</th>
                      <th className="px-3 py-2 text-left w-40 border-r border-[#0B5643] font-bold text-white">MORNING (L)</th>
                      <th className="px-3 py-2 text-left w-40 border-r border-[#0B5643] font-bold text-white">EVENING (L)</th>
                      <th className="px-3 py-2 text-left w-40 border-r border-[#0B5643] font-bold text-white">TOTAL (L)</th>
                      <th className="px-3 py-2 text-left font-bold text-white">RECORDED BY</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white">
                    {goatMilkRecords.map((m, idx) => (
                      <tr key={m.no} className={`border-b border-slate-300 ${idx % 2 === 1 ? 'bg-[#F4FBF8]' : 'bg-white'} hover:bg-emerald-50/50`}>
                        <td className="px-2.5 py-2 text-center border-r border-slate-300 font-medium text-slate-600">
                          {m.no}
                        </td>
                        <td className="px-3 py-2 border-r border-slate-300 font-mono text-slate-800">
                          {m.date}
                        </td>
                        <td className="px-3 py-2 border-r border-slate-300">
                          {m.morning}
                        </td>
                        <td className="px-3 py-2 border-r border-slate-300">
                          {m.evening}
                        </td>
                        <td className="px-3 py-2 border-r border-slate-300 font-bold text-emerald-700">
                          {m.total}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {m.recordedBy}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer with Strictly Eligibility-Gated Actions */}
        <div className="px-4 sm:px-6 py-3 bg-emerald-50/75 border-t border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900/80 shrink-0">
          <div className="flex items-center gap-2">
            <strong className="font-mono font-bold text-emerald-950">
              #{currentGoat.tag_number}
            </strong>
            <span className="text-emerald-400">•</span>
            <span>{currentGoat.breed}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {isAliveOnFarm && onOpenAddRecord && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddRecord('health', currentGoat.tag_number);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <Stethoscope className="w-3.5 h-3.5" />
                <span>Log Health Check</span>
              </button>
            )}

            {isFlushingEligible && (
              <button
                type="button"
                onClick={handleQuickFlushingEnroll}
                className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Doe Flushing</span>
              </button>
            )}

            {isBuckConditioningEligible && (
              <button
                type="button"
                onClick={handleQuickBuckPrepEnroll}
                className="px-2.5 py-1.5 rounded-xl border border-blue-300 bg-white hover:bg-blue-50 text-blue-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Buck Conditioning</span>
              </button>
            )}

            {isMatingEligible && onOpenAddRecord && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddRecord('breeding', currentGoat.tag_number);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <GitMerge className="w-3.5 h-3.5" />
                <span>Log Mating</span>
              </button>
            )}

            {isBirthEligible && onNavigate && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('breeding_estimator', 'pregnancy_kidding');
                }}
                className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <Baby className="w-3.5 h-3.5" />
                <span>Record Birth</span>
              </button>
            )}

            {isMilkEligible && onOpenAddRecord && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddRecord('milk', currentGoat.tag_number);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <Milk className="w-3.5 h-3.5" />
                <span>Log Milk</span>
              </button>
            )}

            {isSaleEligible && onOpenAddRecord && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAddRecord('sale', currentGoat.tag_number);
                }}
                className="px-2.5 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <DollarSign className="w-3.5 h-3.5" />
                <span>Record Sale</span>
              </button>
            )}

            {isPendingDeathConfirmation && onNavigate && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('health_vet', 'mortality');
                }}
                className="px-2.5 py-1.5 rounded-xl border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shadow-2xs"
              >
                <Skull className="w-3.5 h-3.5" />
                <span>Confirm Death</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer shadow-2xs"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
