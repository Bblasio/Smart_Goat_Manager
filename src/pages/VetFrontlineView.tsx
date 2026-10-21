import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useUnits } from '../context/UnitsContext';
import {
  GoatRecord,
  QuarantineRoutineItem,
  MedicationRecord,
  HealthRecord,
  FarmActivity,
  VaccinationEvent,
  FarmTaskItem,
} from '../types';
import {
  Stethoscope,
  CalendarCheck,
  Search,
  PlusCircle,
  Bell,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Activity,
  HeartPulse,
  Sparkles,
  ShieldCheck,
  ShieldAlert,
  Check,
  ChevronRight,
  Package,
  Receipt,
  LogOut,
  Pill,
  Baby,
  Skull,
  BadgeCheck,
  Calendar,
  AlertCircle,
  Flame,
  Syringe,
  GitMerge,
  Eye,
  Thermometer,
} from 'lucide-react';

export const VetFrontlineView: React.FC = () => {
  const {
    farmName,
    activeStaffUser,
    activeRole,
    setActiveRole,
    logout,
    goats,
    updateGoat,
    farmTasks,
    toggleTaskDone,
    addFarmTask,
    breeding,
    updateBreeding,
    buckConditioningRecords,
    updateBuckConditioningRecord,
    medications,
    updateMedication,
    expenses,
    addExpense,
    health,
    addHealth,
    mortalities,
    addMortality,
    updateQuarantineRoutine,
    logActivity,
    activities,
    vaccinationEvents,
  } = useFarm();

  const { showToast } = useToast();
  const { currency } = useUnits();

  // 4 Core Main Navigation Pages (Same 4 pages structure as Staff frontline)
  type VetTab = 'tasks' | 'goats' | 'record' | 'alerts';
  const [activeTab, setActiveTab] = useState<VetTab>('tasks');

  // Sub-pages in "Tasks": Pending vs Recent (Same division as Staff frontline)
  const [taskTab, setTaskTab] = useState<'pending' | 'recent'>('pending');

  // Sub-page in "Goats": selected goat profile for clinical inspection
  const [selectedGoatProfile, setSelectedGoatProfile] = useState<GoatRecord | null>(null);
  const [goatSearchQuery, setGoatSearchQuery] = useState('');

  // Sub-pages in "Record"
  type VetRecordAction =
    | 'health'
    | 'ultrasound'
    | 'buck_check'
    | 'confirm_death'
    | 'clear_sale'
    | 'pharmacy'
    | 'expense';
  const [activeRecordAction, setActiveRecordAction] = useState<VetRecordAction>('health');

  const vetName = activeStaffUser?.full_name || 'Veterinary Officer';
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // -------------------------------------------------------------
  // 1. TASKS: Due Activities (Quarantine Group, Vaccinations, Clinical Cases)
  // -------------------------------------------------------------

  // Quarantine Goats (Isolated animals under biosecurity protocol)
  const quarantineGoats = useMemo(() => {
    return goats.filter(g => (g.status || '').toLowerCase() === 'quarantine');
  }, [goats]);

  interface ScheduledVaccineItem {
    id: string;
    source: 'event' | 'task';
    title: string;
    target: string;
    targetGroup?: string;
    date: string;
    status: 'Scheduled' | 'Overdue';
    animalCount: number;
    notes?: string;
    protocol?: string;
    scheduledBy: string;
    taskId?: string;
    tag?: string;
  }

  // Vaccinations Scheduled by Owner / Admin
  const scheduledVaccinations = useMemo<ScheduledVaccineItem[]>(() => {
    // 1. From vaccinationEvents
    const fromEvents: ScheduledVaccineItem[] = (vaccinationEvents || [])
      .filter(v => v.status === 'Scheduled' || v.status === 'Overdue')
      .map(v => ({
        id: v.id,
        source: 'event',
        title: v.vaccine_name,
        target: v.target_label || (v.target_group ? `Group ${v.target_group}` : 'Herd'),
        targetGroup: v.target_group,
        date: v.date,
        status: (v.status === 'Overdue' ? 'Overdue' : 'Scheduled') as 'Scheduled' | 'Overdue',
        animalCount: v.animal_count || v.goat_ids?.length || 1,
        notes: v.notes,
        protocol: v.protocol,
        scheduledBy: 'Owner / Admin',
      }));

    // 2. From farmTasks (category === 'vaccination' or title contains 'vaccin')
    const fromTasks: ScheduledVaccineItem[] = (farmTasks || [])
      .filter(
        t =>
          !t.is_completed &&
          ((t.category || '').toLowerCase() === 'vaccination' ||
            (t.title || '').toLowerCase().includes('vaccin') ||
            (t.description || '').toLowerCase().includes('vaccin'))
      )
      .map(t => ({
        id: t.id,
        source: 'task',
        title: t.title,
        target: t.tag ? `#${t.tag}` : 'Scheduled Herd',
        targetGroup: undefined,
        date: t.due_date,
        status: t.urgency === 'urgent' ? ('Overdue' as const) : ('Scheduled' as const),
        animalCount: 1,
        notes: t.description,
        protocol: undefined,
        scheduledBy: t.created_by || 'Owner / Admin',
        taskId: t.id,
        tag: t.tag,
      }));

    // Deduplicate by title & date if overlapping
    const combined: ScheduledVaccineItem[] = [...fromEvents];
    for (const task of fromTasks) {
      const exists = combined.some(
        c => c.title.toLowerCase() === task.title.toLowerCase() && c.date === task.date
      );
      if (!exists) {
        combined.push(task);
      }
    }

    return combined;
  }, [vaccinationEvents, farmTasks]);

  // Animals Flagged or Reported by Staff like Critical, Under Observation, Under Treatment
  const flaggedClinicalGoats = useMemo(() => {
    return goats
      .filter(g => {
        if (g.status === 'Sold' || g.status === 'Dead' || g.status === 'Deceased') return false;
        const st = (g.status || '').toLowerCase().trim();
        return (
          st === 'critical' ||
          st === 'under observation' ||
          st === 'observation' ||
          st === 'under treatment' ||
          st === 'treatment' ||
          st === 'sick' ||
          st === 'awaiting vet' ||
          Boolean(g.awaiting_vet_confirmation)
        );
      })
      .sort((a, b) => {
        const priority = (s?: string, awaiting?: boolean) => {
          if (awaiting) return 4;
          const low = (s || '').toLowerCase();
          if (low.includes('critical') || low.includes('awaiting')) return 4;
          if (low.includes('observation') || low.includes('sick')) return 3;
          if (low.includes('treatment')) return 2;
          return 1;
        };
        return priority(b.status, b.awaiting_vet_confirmation) - priority(a.status, a.awaiting_vet_confirmation);
      });
  }, [goats]);

  // Total pending items count for badge
  const pendingDueCount = useMemo(() => {
    const qCount = quarantineGoats.length > 0 ? 1 : 0;
    return qCount + scheduledVaccinations.length + flaggedClinicalGoats.length;
  }, [quarantineGoats, scheduledVaccinations, flaggedClinicalGoats]);

  // -------------------------------------------------------------
  // TASKS: Recent Activities (Personal Vet Activities, Privacy Preserved, Max 20)
  // -------------------------------------------------------------
  const myRecentVetActivities = useMemo(() => {
    const currentId = activeStaffUser?.id;
    const currentName = (activeStaffUser?.full_name || vetName || '').toLowerCase().trim();
    const currentUsername = (activeStaffUser?.username || '').toLowerCase().trim();

    const userActivities = (activities || []).filter(act => {
      // 1. Direct ID match
      if (currentId && act.user_id && act.user_id === currentId) {
        return true;
      }
      // 2. Direct user_name match
      if (act.user_name) {
        const uLower = act.user_name.toLowerCase().trim();
        if (
          (currentName && (uLower.includes(currentName) || currentName.includes(uLower))) ||
          (currentUsername && (uLower.includes(currentUsername) || currentUsername.includes(uLower))) ||
          uLower.includes('vet')
        ) {
          return true;
        }
      }
      // 3. Action text match
      if (act.action) {
        const actLower = act.action.toLowerCase();
        if (
          (currentName && (actLower.startsWith(currentName) || actLower.includes(`${currentName} `))) ||
          (currentUsername && (actLower.startsWith(currentUsername) || actLower.includes(`${currentUsername} `))) ||
          actLower.includes('veterinary') ||
          actLower.includes('vet conducted') ||
          actLower.includes('vet certified') ||
          actLower.includes('dr.')
        ) {
          return true;
        }
      }
      return false;
    });

    const sorted = [...userActivities].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    // Deduplicate
    const deduped: typeof userActivities = [];
    for (const item of sorted) {
      const itemActionNorm = item.action ? item.action.toLowerCase() : '';
      const itemTime = new Date(item.timestamp).getTime();
      const isDuplicate = deduped.some(existing => {
        const existingTime = new Date(existing.timestamp).getTime();
        if (Math.abs(itemTime - existingTime) > 10000) return false;
        const existingActionNorm = existing.action ? existing.action.toLowerCase() : '';
        if (itemActionNorm === existingActionNorm) return true;
        if (itemActionNorm.includes('health') && existingActionNorm.includes('health')) return true;
        if (itemActionNorm.includes('ultrasound') && existingActionNorm.includes('ultrasound')) return true;
        if (itemActionNorm.includes('mortality') && existingActionNorm.includes('mortality')) return true;
        return false;
      });
      if (!isDuplicate) {
        deduped.push(item);
      }
    }

    return deduped.slice(0, 20);
  }, [activities, activeStaffUser, vetName]);

  const formatVetActionDisplay = (actionText: string) => {
    if (!actionText) return '';
    let formatted = actionText.trim();

    // Strip vet name or username if prepended at start so it doesn't appear twice
    const knownNames = [
      activeStaffUser?.full_name,
      activeStaffUser?.username,
      vetName,
      'dr. ' + (activeStaffUser?.full_name || ''),
      'dr. ' + (activeStaffUser?.username || ''),
      'dr. ' + vetName,
      'dr.',
      'veterinary officer',
      'veterinarian',
      'vet',
    ].filter(Boolean) as string[];

    for (const name of knownNames) {
      const trimmed = name.trim();
      if (!trimmed) continue;
      const regex = new RegExp(`^${trimmed}\\s+`, 'i');
      if (regex.test(formatted)) {
        formatted = formatted.replace(regex, '');
        formatted = formatted.charAt(0).toUpperCase() + formatted.slice(1);
        break;
      }
    }

    // Clean up statement prefixes
    if (/^logged health event:?\s*/i.test(formatted)) {
      formatted = formatted.replace(/^logged health event:?\s*/i, 'Recorded health event: ');
    } else if (/^logged routine checkup for\s*/i.test(formatted)) {
      formatted = formatted.replace(/^logged routine checkup for\s*/i, 'Conducted routine checkup for ');
    } else if (/^logged illness \/ injury for\s*/i.test(formatted)) {
      formatted = formatted.replace(/^logged illness \/ injury for\s*/i, 'Treated illness / injury for ');
    } else if (/^logged vaccination for\s*/i.test(formatted)) {
      formatted = formatted.replace(/^logged vaccination for\s*/i, 'Administered vaccine to ');
    } else if (/^completed pregnancy ultrasound for\s*/i.test(formatted)) {
      formatted = formatted.replace(/^completed pregnancy ultrasound for\s*/i, 'Conducted pregnancy ultrasound for ');
    } else if (/^certified buck\s*/i.test(formatted)) {
      formatted = formatted.replace(/^certified buck\s*/i, 'Certified buck ');
    } else if (/^certified cause of death for\s*/i.test(formatted)) {
      formatted = formatted.replace(/^certified cause of death for\s*/i, 'Certified cause of death for ');
    } else if (/^cleared goat\s*/i.test(formatted)) {
      formatted = formatted.replace(/^cleared goat\s*/i, 'Cleared goat ');
    } else if (/^submitted clinical expense\s*/i.test(formatted)) {
      formatted = formatted.replace(/^submitted clinical expense\s*/i, 'Submitted clinical expense: ');
    }

    return formatted;
  };

  const handleMarkTaskDone = async (taskId: string, title?: string) => {
    try {
      await toggleTaskDone(taskId, true, title);
      showToast('Clinical item resolved & task closed', 'success');
    } catch {
      showToast('Failed to update task', 'error');
    }
  };

  const handleCompleteVetRoutine = async (
    goatTag: string,
    routineId: string,
    routineName: string
  ) => {
    try {
      await updateQuarantineRoutine(goatTag, routineId, true, vetName, 'Clinical protocol certified');
      showToast(`Certified: ${routineName} for #${goatTag}`, 'success');
    } catch {
      showToast('Could not record routine', 'error');
    }
  };

  // -------------------------------------------------------------
  // 2. GOATS: Strictly Clinical Conditions (Under Observation, Under Treatment, Quarantine, Critical, Pregnant)
  // -------------------------------------------------------------
  type ClinicalConditionFilter =
    | 'ALL'
    | 'Critical'
    | 'Under Observation'
    | 'Under Treatment'
    | 'Quarantine'
    | 'Pregnant';
  const [clinicalConditionFilter, setClinicalConditionFilter] =
    useState<ClinicalConditionFilter>('ALL');

  // Filter strictly to non-active and non-sold goats with specified clinical conditions
  const clinicalHerd = useMemo(() => {
    return goats.filter(g => {
      const st = (g.status || 'Active').toLowerCase().trim();
      // Literally exclude Active, Sold, and deceased from active clinical herd list
      if (st === 'active' || st === 'sold' || st === 'dead' || st === 'deceased') return false;

      const isCritical = st === 'critical';
      const isObs = st === 'observation' || st === 'under observation';
      const isTreat = st === 'under treatment' || st === 'treatment' || st === 'sick';
      const isQuarantine = st === 'quarantine';
      const isPregnant = st === 'pregnant';
      const isAwaitingVet = st === 'awaiting vet' || Boolean(g.awaiting_vet_confirmation);

      return isCritical || isObs || isTreat || isQuarantine || isPregnant || isAwaitingVet;
    });
  }, [goats]);

  const clinicalCounts = useMemo(() => {
    let critical = 0;
    let observation = 0;
    let treatment = 0;
    let quarantine = 0;
    let pregnant = 0;

    clinicalHerd.forEach(g => {
      const st = (g.status || '').toLowerCase().trim();
      if (st === 'critical' || st === 'awaiting vet' || g.awaiting_vet_confirmation) critical++;
      else if (st === 'observation' || st === 'under observation') observation++;
      else if (st === 'under treatment' || st === 'treatment' || st === 'sick') treatment++;
      else if (st === 'quarantine') quarantine++;
      else if (st === 'pregnant') pregnant++;
    });

    return { critical, observation, treatment, quarantine, pregnant };
  }, [clinicalHerd]);

  const filteredClinicalGoats = useMemo(() => {
    return clinicalHerd
      .filter(g => {
        const cleanQ = goatSearchQuery.trim().toLowerCase();
        const matchSearch =
          !cleanQ ||
          g.tag_number.toLowerCase().includes(cleanQ) ||
          (g.name && g.name.toLowerCase().includes(cleanQ)) ||
          (g.breed && g.breed.toLowerCase().includes(cleanQ)) ||
          (g.notes && g.notes.toLowerCase().includes(cleanQ)) ||
          (g.status && g.status.toLowerCase().includes(cleanQ));

        if (!matchSearch) return false;

        if (clinicalConditionFilter === 'ALL') return true;
        const st = (g.status || '').toLowerCase().trim();

        if (clinicalConditionFilter === 'Critical') {
          return st === 'critical' || st === 'awaiting vet' || Boolean(g.awaiting_vet_confirmation);
        }
        if (clinicalConditionFilter === 'Under Observation') {
          return st === 'observation' || st === 'under observation';
        }
        if (clinicalConditionFilter === 'Under Treatment') {
          return st === 'under treatment' || st === 'treatment' || st === 'sick';
        }
        if (clinicalConditionFilter === 'Quarantine') {
          return st === 'quarantine';
        }
        if (clinicalConditionFilter === 'Pregnant') {
          return st === 'pregnant';
        }
        return true;
      })
      .sort((a, b) => {
        const getPri = (st?: string, awaiting?: boolean) => {
          if (awaiting) return 5;
          const s = (st || '').toLowerCase();
          if (s.includes('critical') || s.includes('awaiting')) return 4;
          if (s.includes('observation')) return 3;
          if (s.includes('treatment') || s.includes('sick')) return 2;
          if (s.includes('quarantine')) return 1;
          return 0; // pregnant
        };
        return getPri(b.status, b.awaiting_vet_confirmation) - getPri(a.status, a.awaiting_vet_confirmation);
      });
  }, [clinicalHerd, goatSearchQuery, clinicalConditionFilter]);

  const selectedGoatHealthHistory = useMemo(() => {
    if (!selectedGoatProfile) return [];
    const cleanTag = selectedGoatProfile.tag_number.toUpperCase();
    return health.filter(
      h => h.goat_id === selectedGoatProfile.id || (h.notes && h.notes.includes(cleanTag))
    );
  }, [selectedGoatProfile, health]);

  // -------------------------------------------------------------
  // 3. RECORD FORMS STATE & HANDLERS
  // -------------------------------------------------------------
  // A. Log Health Event Form
  const [healthTag, setHealthTag] = useState('');
  const [healthEventType, setHealthEventType] = useState<
    'Routine Checkup' | 'Vaccination' | 'Deworming (FAMACHA)' | 'Illness / Injury'
  >('Illness / Injury');
  const [healthDiagnosis, setHealthDiagnosis] = useState('');
  const [healthMedicationId, setHealthMedicationId] = useState('');
  const [healthMedDose, setHealthMedDose] = useState<number>(2);
  const [healthMedUnit, setHealthMedUnit] = useState<string>('ml');
  const [healthWithdrawalDays, setHealthWithdrawalDays] = useState<number>(0);
  const [healthNewStatus, setHealthNewStatus] = useState<
    'Healthy' | 'Under observation' | 'Treated / Recovering'
  >('Treated / Recovering');
  const [healthNotes, setHealthNotes] = useState('');

  // B. Pregnancy Ultrasound Form
  const [ultrasoundDoeTag, setUltrasoundDoeTag] = useState('');
  const [ultrasoundResult, setUltrasoundResult] = useState<'Pregnant' | 'Not Pregnant'>('Pregnant');
  const [ultrasoundFetuses, setUltrasoundFetuses] = useState<'Single' | 'Twins' | 'Triplets'>('Twins');
  const [ultrasoundExpectedDate, setUltrasoundExpectedDate] = useState(
    new Date(Date.now() + 100 * 86400000).toISOString().split('T')[0]
  );
  const [ultrasoundNotes, setUltrasoundNotes] = useState('');

  // C. Buck BSE Form
  const [buckTag, setBuckTag] = useState('');
  const [buckReadiness, setBuckReadiness] = useState<'Ready' | 'Conditioning'>('Ready');
  const [scrotalSize, setScrotalSize] = useState<number>(32);
  const [semenScore, setSemenScore] = useState<'Excellent' | 'Good' | 'Fair' | 'Poor'>('Good');
  const [buckNotes, setBuckNotes] = useState('');

  // D. Confirm Death Form (Necropsy & Certification)
  const [deathTag, setDeathTag] = useState('');
  const [isFalseAlarm, setIsFalseAlarm] = useState(false);
  const [deathCause, setDeathCause] = useState('Enterotoxemia (Pulpy Kidney)');
  const [customDeathCause, setCustomDeathCause] = useState('');
  const [deathDate, setDeathDate] = useState(todayStr);
  const [necropsyFindings, setNecropsyFindings] = useState('');

  // E. Clear for Sale Form
  const [saleClearTag, setSaleClearTag] = useState('');
  const [saleClearNotes, setSaleClearNotes] = useState('');

  // F. Vet Expense Form
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState<number>(0);

  // Pharmacy FEFO
  const sortedMedications = useMemo(() => {
    return [...medications].sort((a, b) => {
      const expA = a.expiry_date ? new Date(a.expiry_date).getTime() : Infinity;
      const expB = b.expiry_date ? new Date(b.expiry_date).getTime() : Infinity;
      return expA - expB;
    });
  }, [medications]);

  // Goats flagged Awaiting Vet
  const goatsAwaitingVetDeath = useMemo(() => {
    return goats.filter(g => g.status === 'Awaiting Vet' || g.awaiting_vet_confirmation);
  }, [goats]);

  // Submit Health Event
  const handleSubmitHealthEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!healthTag.trim()) {
      showToast('Select a goat tag', 'error');
      return;
    }
    const cleanTag = healthTag.trim().toUpperCase();
    const goat = goats.find(g => g.tag_number.toUpperCase() === cleanTag);
    if (!goat) {
      showToast(`Goat #${cleanTag} not found`, 'error');
      return;
    }

    try {
      let drugName = '';
      if (healthMedicationId) {
        const drug = medications.find(m => m.id === healthMedicationId);
        if (drug) {
          drugName = drug.name;
          const newQty = Math.max(0, drug.quantity - healthMedDose);
          await updateMedication(drug.id, { quantity: newQty });
        }
      }

      let withdrawalDate: string | undefined = undefined;
      if (healthWithdrawalDays > 0) {
        withdrawalDate = new Date(Date.now() + healthWithdrawalDays * 86400000).toISOString().split('T')[0];
      }

      await addHealth({
        goat_id: goat.id,
        condition: healthDiagnosis || `${healthEventType} conducted by Dr. ${vetName}`,
        treatment: drugName ? `${drugName} (${healthMedDose} ${healthMedUnit})` : 'Clinical Examination',
        checkup_date: todayStr,
        checkup_type:
          healthEventType === 'Vaccination'
            ? 'Vaccination'
            : healthEventType === 'Deworming (FAMACHA)'
            ? 'Deworming'
            : healthEventType === 'Routine Checkup'
            ? 'Routine'
            : 'Illness',
        status:
          healthNewStatus === 'Healthy'
            ? 'Healthy'
            : healthNewStatus === 'Under observation'
            ? 'Observation'
            : 'Under Treatment',
        vet_name: vetName,
        notes: `${healthNotes}. Withdrawal hold: ${healthWithdrawalDays} days (until ${withdrawalDate || 'N/A'}).`,
        date: todayStr,
        type: healthEventType,
        diagnosis: healthDiagnosis || `${healthEventType} conducted by Dr. ${vetName}`,
      });

      await updateGoat(goat.id, {
        status: healthNewStatus === 'Healthy' ? 'Active' : (healthNewStatus as any),
        withdrawal_expiry: withdrawalDate,
        cleared_for_sale: false,
      });

      const matchingTask = farmTasks.find(
        t => !t.is_completed && t.tag && t.tag.toUpperCase() === cleanTag
      );
      if (matchingTask) {
        await toggleTaskDone(matchingTask.id, true, matchingTask.title);
      }

      await logActivity(
        `${vetName} logged ${healthEventType} for #${cleanTag}`,
        'Health',
        `Diagnosis: ${healthDiagnosis || 'Exam'} • Rx: ${drugName || 'None'} • Withdrawal: ${healthWithdrawalDays}d`
      );

      showToast(`Clinical record saved for #${cleanTag}`, 'success');
      setHealthTag('');
      setHealthDiagnosis('');
      setHealthMedicationId('');
      setHealthNotes('');
      setActiveTab('tasks');
    } catch {
      showToast('Failed to record clinical event', 'error');
    }
  };

  // Submit Pregnancy Ultrasound Scan
  const handleSubmitUltrasound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ultrasoundDoeTag.trim()) {
      showToast('Select a doe tag', 'error');
      return;
    }
    const cleanDoe = ultrasoundDoeTag.trim().toUpperCase();
    const matchBreeding = breeding.find(
      b => b.female_id.toUpperCase() === cleanDoe && b.status === 'Active'
    );

    try {
      if (ultrasoundResult === 'Pregnant') {
        if (matchBreeding) {
          await updateBreeding(matchBreeding.id, {
            conception_status: 'Confirmed',
            expected_birth: ultrasoundExpectedDate,
            confirmation_date: todayStr,
            notes: `Ultrasound confirmed: ${ultrasoundFetuses} (${ultrasoundNotes}) by ${vetName}`,
          });
        }
        const goat = goats.find(g => g.tag_number.toUpperCase() === cleanDoe);
        if (goat) {
          await updateGoat(goat.id, { status: 'Pregnant' });
        }
        showToast(`Doe #${cleanDoe} certified Pregnant (${ultrasoundFetuses})!`, 'success');
      } else {
        if (matchBreeding) {
          await updateBreeding(matchBreeding.id, {
            conception_status: 'Failed',
            notes: `Ultrasound scan open/empty on ${todayStr} by ${vetName}. Notes: ${ultrasoundNotes}`,
          });
        }
        const goat = goats.find(g => g.tag_number.toUpperCase() === cleanDoe);
        if (goat) {
          await updateGoat(goat.id, { status: 'Active' });
        }
        showToast(`Doe #${cleanDoe} marked Open (Failed)`, 'info');
      }

      const matchTask = farmTasks.find(
        t =>
          !t.is_completed &&
          t.title.toLowerCase().includes('ultrasound') &&
          t.tag?.toUpperCase() === cleanDoe
      );
      if (matchTask) {
        await toggleTaskDone(matchTask.id, true, matchTask.title);
      }

      await logActivity(
        `${vetName} completed pregnancy ultrasound for #${cleanDoe}`,
        'Breeding',
        `Result: ${ultrasoundResult} ${ultrasoundResult === 'Pregnant' ? `(${ultrasoundFetuses})` : ''}`
      );

      setUltrasoundDoeTag('');
      setActiveTab('tasks');
    } catch {
      showToast('Failed to record ultrasound', 'error');
    }
  };

  // Submit Buck BSE Check
  const handleSubmitBuckCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buckTag.trim()) {
      showToast('Select a buck tag', 'error');
      return;
    }
    const cleanBuck = buckTag.trim().toUpperCase();
    const buckRecord = buckConditioningRecords.find(b => b.buck_tag.toUpperCase() === cleanBuck);

    try {
      if (buckRecord) {
        await updateBuckConditioningRecord(buckRecord.id, {
          breeding_readiness: buckReadiness,
          notes: `BSE Examined by ${vetName}: Scrotal: ${scrotalSize}cm, Semen: ${semenScore}. Notes: ${buckNotes}`,
        });
      }

      const goat = goats.find(g => g.tag_number.toUpperCase() === cleanBuck);
      if (goat) {
        await updateGoat(goat.id, {
          scrotal_circumference_cm: scrotalSize,
          buck_conditioning_status: buckReadiness === 'Ready' ? 'Ready' : 'In Progress',
        });
      }

      const matchTask = farmTasks.find(
        t =>
          !t.is_completed &&
          t.title.toLowerCase().includes('soundness') &&
          t.tag?.toUpperCase() === cleanBuck
      );
      if (matchTask) {
        await toggleTaskDone(matchTask.id, true, matchTask.title);
      }

      await logActivity(
        `${vetName} certified Buck #${cleanBuck} Breeding Readiness: ${buckReadiness}`,
        'Breeding',
        `Scrotal: ${scrotalSize}cm • Semen Score: ${semenScore}`
      );

      showToast(`Buck #${cleanBuck} status updated to ${buckReadiness}`, 'success');
      setBuckTag('');
      setActiveTab('tasks');
    } catch {
      showToast('Failed to update buck readiness', 'error');
    }
  };

  // Submit Death Confirmation (Necropsy / False Alarm)
  const handleSubmitConfirmDeath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deathTag.trim()) {
      showToast('Select goat tag', 'error');
      return;
    }
    const cleanTag = deathTag.trim().toUpperCase();
    const goat = goats.find(g => g.tag_number.toUpperCase() === cleanTag);
    if (!goat) {
      showToast(`Goat #${cleanTag} not found`, 'error');
      return;
    }

    try {
      if (isFalseAlarm) {
        await updateGoat(goat.id, {
          status: 'Active',
          awaiting_vet_confirmation: false,
          death_reported_by: undefined,
          death_sighting_notes: undefined,
        });

        await logActivity(
          `${vetName} cleared false alarm mortality sighting for #${cleanTag}`,
          'Mortality',
          'Animal examined and confirmed alive and healthy. Returned to active herd.'
        );

        showToast(`False alarm cleared for #${cleanTag}. Returned to Active herd.`, 'info');
      } else {
        const cause = customDeathCause.trim() || deathCause;
        await addMortality({
          goat_id: goat.id,
          goat_name: goat.name,
          breed: goat.breed,
          gender: goat.gender,
          death_date: deathDate,
          death_cause: cause,
          death_examiner: vetName,
          death_notes:
            necropsyFindings || 'Clinical cause certified post-mortem by veterinary officer.',
        });

        const matchTask = farmTasks.find(
          t => !t.is_completed && t.tag?.toUpperCase() === cleanTag && t.title.toLowerCase().includes('death')
        );
        if (matchTask) {
          await toggleTaskDone(matchTask.id, true, matchTask.title);
        }

        await logActivity(
          `${vetName} certified cause of death for #${cleanTag}: ${cause}`,
          'Mortality',
          `Necropsy findings: ${necropsyFindings || 'Certified clinical necropsy.'}`
        );

        showToast(
          `Death confirmed for #${cleanTag}. Herd census and mortality rate updated.`,
          'success'
        );
      }

      setDeathTag('');
      setNecropsyFindings('');
      setActiveTab('tasks');
    } catch {
      showToast('Failed to process mortality certification', 'error');
    }
  };

  // Submit Clear for Sale
  const handleSubmitClearForSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleClearTag.trim()) {
      showToast('Select a goat tag', 'error');
      return;
    }
    const cleanTag = saleClearTag.trim().toUpperCase();
    const goat = goats.find(g => g.tag_number.toUpperCase() === cleanTag);
    if (!goat) {
      showToast(`Goat #${cleanTag} not found`, 'error');
      return;
    }

    if (goat.withdrawal_expiry) {
      const expDate = new Date(goat.withdrawal_expiry);
      if (expDate.getTime() > Date.now()) {
        showToast(
          `WARNING: Goat #${cleanTag} is still under active drug withdrawal hold until ${goat.withdrawal_expiry}!`,
          'warning'
        );
      }
    }

    try {
      await updateGoat(goat.id, {
        cleared_for_sale: true,
        cleared_for_sale_at: todayStr,
        cleared_by_vet: vetName,
      });

      await logActivity(
        `${vetName} cleared Goat #${cleanTag} for commercial sale`,
        'General',
        `Biosecurity & health criteria passed. Notes: ${saleClearNotes || 'Healthy, past withdrawal hold.'}`
      );

      showToast(`Goat #${cleanTag} marked Cleared for Sale`, 'success');
      setSaleClearTag('');
      setSaleClearNotes('');
      setActiveTab('tasks');
    } catch {
      showToast('Failed to clear goat for sale', 'error');
    }
  };

  // Submit Vet Expense
  const handleSubmitVetExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expenseAmount <= 0) {
      showToast('Enter valid expense amount', 'error');
      return;
    }

    try {
      await addExpense({
        category: 'Vet',
        title: expenseTitle || 'Veterinary medicines and lab consumables',
        amount: Number(expenseAmount),
        date: todayStr,
        submitted_by: vetName,
        approval_status: 'Pending',
        notes: `Submitted by Veterinarian ${vetName} for owner approval queue.`,
      });

      await logActivity(
        `${vetName} submitted clinical expense for approval: ${currency} ${expenseAmount}`,
        'General',
        `Title: ${expenseTitle || 'Vet consumables'} • Awaiting Owner Review`
      );

      showToast('Clinical expense sent to Owner approval queue', 'success');
      setExpenseAmount(0);
      setExpenseTitle('');
      setActiveTab('tasks');
    } catch {
      showToast('Failed to submit expense', 'error');
    }
  };

  // -------------------------------------------------------------
  // 4. ALERTS / QUARANTINE DATA (Quarantine Unit + Clinical Alerts)
  // -------------------------------------------------------------
  const alertsList = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      category: string;
      urgency: 'high' | 'normal';
      desc: string;
      date: string;
    }> = [];

    // Goats awaiting vet death certification
    goatsAwaitingVetDeath.forEach(g => {
      list.push({
        id: `await-death-${g.id}`,
        title: `Mortality Verification Pending: #${g.tag_number}`,
        category: 'Biosecurity',
        urgency: 'high',
        desc: `Staff reported death sighting (${g.death_reported_by || 'Staff'}). Perform clinical necropsy.`,
        date: todayStr,
      });
    });

    // Goats in observation / sick
    goats
      .filter(g => g.status === 'Observation' || g.status === 'Critical')
      .forEach(g => {
        list.push({
          id: `sick-${g.id}`,
          title: `${g.status === 'Critical' ? 'CRITICAL SICK ANIMAL' : 'Goat in Observation'}: #${g.tag_number}`,
          category: 'Clinical',
          urgency: 'high',
          desc: `Triage required: ${g.notes || 'Staff flagged observation'}.`,
          date: todayStr,
        });
      });

    // Expired or near-expiry drugs in pharmacy
    medications.forEach(m => {
      if (m.expiry_date) {
        const expTime = new Date(m.expiry_date).getTime();
        const diffDays = Math.round((expTime - Date.now()) / 86400000);
        if (diffDays <= 0) {
          list.push({
            id: `exp-drug-${m.id}`,
            title: `EXPIRED DRUG: ${m.name}`,
            category: 'Pharmacy',
            urgency: 'high',
            desc: `Batch #${m.batch_number || 'N/A'} expired on ${m.expiry_date}. Quarantined from administration.`,
            date: m.expiry_date,
          });
        } else if (diffDays <= 30) {
          list.push({
            id: `near-drug-${m.id}`,
            title: `Drug Expiring Soon: ${m.name} (${diffDays}d left)`,
            category: 'Pharmacy',
            urgency: 'normal',
            desc: `Batch #${m.batch_number || 'N/A'} expires on ${m.expiry_date}. Use first (FEFO).`,
            date: m.expiry_date,
          });
        }
      }
    });

    return list;
  }, [goatsAwaitingVetDeath, goats, medications, todayStr]);

  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);
  const activeAlerts = useMemo(() => {
    return alertsList.filter(a => !dismissedAlerts.includes(a.id));
  }, [alertsList, dismissedAlerts]);

  return (
    <div className="min-h-screen bg-[#f8f9fa] dark:bg-[#121312] text-stone-900 dark:text-stone-100 pb-24 md:pb-10 font-sans antialiased">
      {/* Top Frontline Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#181a19]/95 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                <span className="font-semibold text-stone-900 dark:text-stone-100">
                  {farmName || 'Lula Farm'}
                </span>
                <span>/</span>
                <span className="text-blue-700 dark:text-blue-400 font-medium">Veterinary Officer</span>
              </div>
              <p className="text-sm font-bold text-stone-800 dark:text-stone-100 truncate">
                {vetName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeRole === 'Owner' && (
              <button
                type="button"
                onClick={() => setActiveRole('Owner')}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer"
                title="Return to Owner Administrator View"
              >
                Exit to Owner
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Desktop & Tablet Top Nav Switcher (4 Pages: Tasks, Goats, Record, Quarantine) */}
        <div className="hidden sm:flex max-w-6xl mx-auto items-center gap-2 pt-3 mt-1 border-t border-stone-100 dark:border-stone-800/80">
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'tasks'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>Tasks ({pendingDueCount})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('goats');
              setSelectedGoatProfile(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'goats'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Search className="w-4 h-4" />
            <span>Goats ({clinicalHerd.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('record')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'record'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('alerts')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'alerts'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              Quarantine / Alerts ({quarantineGoats.length + activeAlerts.length})
            </span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 py-5">
        {/* ========================================================= */}
        {/* PAGE 1: TASKS (Due Activities: Quarantine, Vaccinations, Clinical Cases | Pending vs Recent) */}
        {/* ========================================================= */}
        {activeTab === 'tasks' && (
          <div className="space-y-4">
            {/* Sub-tab segmented control: Pending vs Recent */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 p-1 bg-stone-200/70 dark:bg-stone-800 rounded-xl max-w-xs">
                <button
                  type="button"
                  onClick={() => setTaskTab('pending')}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    taskTab === 'pending'
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Pending ({pendingDueCount})
                </button>
                <button
                  type="button"
                  onClick={() => setTaskTab('recent')}
                  className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    taskTab === 'recent'
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Recent ({myRecentVetActivities.length})
                </button>
              </div>

              <span className="text-xs text-stone-500 hidden sm:inline">
                {taskTab === 'pending'
                  ? 'Clinical due operations & scheduled medical tasks'
                  : 'Personal clinical actions log (max 20)'}
              </span>
            </div>

            {taskTab === 'pending' ? (
              <div className="space-y-4">
                {/* 1. GROUPED QUARANTINE CARD (Grouped as one indicating animals under it, clicking takes to quarantine page) */}
                <div
                  onClick={() => setActiveTab('alerts')}
                  className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-200 dark:border-amber-800/80 shadow-xs hover:border-amber-400 cursor-pointer transition-all group"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold shadow-xs shrink-0">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                            Quarantine Biosecurity Unit
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-extrabold">
                            {quarantineGoats.length}{' '}
                            {quarantineGoats.length === 1 ? 'Goat' : 'Goats'}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-stone-900 dark:text-stone-100 mt-0.5">
                          {quarantineGoats.length > 0
                            ? `${quarantineGoats.length} animal${
                                quarantineGoats.length === 1 ? '' : 's'
                              } currently isolated under strict observation & biosecurity screening`
                            : 'Quarantine enclosure clear (0 animals currently isolated)'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-400 group-hover:translate-x-0.5 transition-transform shrink-0">
                      <span>View Quarantine Page</span>
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </div>

                  {quarantineGoats.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-amber-200/70 dark:border-amber-800/60 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 mr-1">
                        Animals under isolation:
                      </span>
                      {quarantineGoats.map(g => (
                        <span
                          key={g.id}
                          className="text-xs font-bold font-mono px-2 py-0.5 rounded-lg bg-white dark:bg-stone-900 border border-amber-300 dark:border-amber-700 text-stone-800 dark:text-stone-200 shadow-2xs"
                        >
                          #{g.tag_number} {g.name ? `(${g.name})` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. VACCINATIONS SCHEDULED BY OWNER / ADMIN */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400 font-bold text-xs uppercase tracking-wider">
                      <Syringe className="w-4 h-4" />
                      <span>Owner-Scheduled Vaccinations ({scheduledVaccinations.length})</span>
                    </div>
                    <span className="text-[11px] text-stone-400">Scheduled by Farm Owner</span>
                  </div>

                  {scheduledVaccinations.length === 0 ? (
                    <div className="p-4 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 text-center text-xs text-stone-500">
                      No upcoming vaccinations scheduled by the owner. Herd immunization is on schedule.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {scheduledVaccinations.map(v => (
                        <div
                          key={v.id}
                          className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                                {v.title}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                  v.status === 'Overdue'
                                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                    : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                                }`}
                              >
                                {v.status}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 mt-0.5">
                              Target: <strong>{v.target}</strong> ({v.animalCount} head) • Due:{' '}
                              <strong>{v.date}</strong>
                              {v.notes ? ` • ${v.notes}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (v.tag) {
                                  setHealthTag(v.tag);
                                }
                                setHealthEventType('Vaccination');
                                setHealthDiagnosis(v.title);
                                setActiveRecordAction('health');
                                setActiveTab('record');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                            >
                              <Syringe className="w-3.5 h-3.5" />
                              <span>Administer</span>
                            </button>
                            {v.taskId ? (
                              <button
                                type="button"
                                onClick={() => handleMarkTaskDone(v.taskId!, v.title)}
                                className="px-2.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 text-xs font-semibold cursor-pointer"
                              >
                                Done
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 3. ANIMALS FLAGGED OR REPORTED BY STAFF (Critical, Under Observation, Under Treatment) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                      <HeartPulse className="w-4 h-4" />
                      <span>
                        Animals Flagged &amp; Reported by Staff ({flaggedClinicalGoats.length})
                      </span>
                    </div>
                    <span className="text-[11px] text-stone-400">Critical / Observation / Treatment</span>
                  </div>

                  {flaggedClinicalGoats.length === 0 ? (
                    <div className="p-6 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 text-center text-xs text-stone-500">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-1.5" />
                      <p className="font-bold text-stone-800 dark:text-stone-200">No Sick or Flagged Animals</p>
                      <p className="text-stone-400 mt-0.5">Staff have reported no critical cases or observation alerts.</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {flaggedClinicalGoats.map(goat => {
                        const st = (goat.status || '').toLowerCase();
                        const isCritical = st === 'critical';
                        const isAwaiting = st === 'awaiting vet' || goat.awaiting_vet_confirmation;
                        const isObs = st === 'observation' || st === 'under observation';
                        const isTreat = st === 'under treatment' || st === 'treatment' || st === 'sick';

                        return (
                          <div
                            key={goat.id}
                            className={`p-3.5 bg-white dark:bg-stone-900 rounded-2xl border shadow-2xs flex items-center justify-between gap-3 ${
                              isCritical || isAwaiting
                                ? 'border-rose-300 dark:border-rose-900/70 bg-rose-50/40 dark:bg-rose-950/20'
                                : isObs
                                ? 'border-amber-300 dark:border-amber-900/60 bg-amber-50/30 dark:bg-amber-950/15'
                                : 'border-purple-300 dark:border-purple-900/60 bg-purple-50/20 dark:bg-purple-950/10'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono font-bold text-sm text-stone-900 dark:text-stone-100">
                                  #{goat.tag_number}
                                </span>
                                {goat.name && (
                                  <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                                    ({goat.name})
                                  </span>
                                )}
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                                    isCritical || isAwaiting
                                      ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                                      : isObs
                                      ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                                      : 'bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                                  }`}
                                >
                                  {isAwaiting ? 'Awaiting Vet / Necropsy' : goat.status}
                                </span>
                                {goat.group && (
                                  <span className="text-[11px] text-stone-400">
                                    Group {goat.group}
                                  </span>
                                )}
                              </div>

                              <p className="text-xs text-stone-600 dark:text-stone-300 mt-1 line-clamp-2">
                                {isAwaiting ? (
                                  <span>
                                    Staff reported sighting:{' '}
                                    <strong>{goat.death_reported_by || 'Staff'}</strong>
                                    {goat.death_sighting_notes ? ` • "${goat.death_sighting_notes}"` : ''}
                                  </span>
                                ) : (
                                  <span>
                                    Clinical notes / symptoms:{' '}
                                    {goat.notes || 'Staff flagged for observation.'}
                                  </span>
                                )}
                              </p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {isAwaiting ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDeathTag(goat.tag_number);
                                    setActiveRecordAction('confirm_death');
                                    setActiveTab('record');
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
                                >
                                  Autopsy / Certify
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHealthTag(goat.tag_number);
                                    setHealthDiagnosis(goat.notes || '');
                                    setActiveRecordAction('health');
                                    setActiveTab('record');
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                                >
                                  <Stethoscope className="w-3.5 h-3.5" />
                                  <span>Examine &amp; Treat</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* TAB: RECENT (Personal Vet Activities Only, Privacy Preserved, Max 20) */
              <div className="space-y-3">
                {myRecentVetActivities.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 space-y-2">
                    <Clock className="w-9 h-9 text-stone-400 mx-auto mb-1" />
                    <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">
                      No Personal Clinical Activities Recorded Yet
                    </p>
                    <p className="text-xs text-stone-500 max-w-sm mx-auto">
                      Operations you perform (such as examinations, drug administrations, ultrasound scans, buck BSE checks, necropsies, and quarantine certifications) will appear here in your personal history (max 20).
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {myRecentVetActivities.map(act => {
                      let timeStr = '';
                      if (act.timestamp) {
                        try {
                          const dateObj = new Date(act.timestamp);
                          const isToday = act.timestamp.startsWith(todayStr);
                          if (isToday) {
                            timeStr = dateObj.toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            });
                          } else {
                            timeStr = `${dateObj.toLocaleDateString([], {
                              month: 'short',
                              day: 'numeric',
                            })} • ${dateObj.toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}`;
                          }
                        } catch {
                          timeStr = act.timestamp;
                        }
                      }

                      return (
                        <div
                          key={act.id}
                          className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs flex items-start gap-3"
                        >
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                              act.category === 'Health'
                                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400'
                                : act.category === 'Breeding'
                                ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                                : act.category === 'Mortality'
                                ? 'bg-stone-100 dark:bg-stone-800 border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                                : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {act.category === 'Health' ? (
                              <Stethoscope className="w-4 h-4" />
                            ) : act.category === 'Breeding' ? (
                              <GitMerge className="w-4 h-4" />
                            ) : act.category === 'Mortality' ? (
                              <Skull className="w-4 h-4" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                                  act.category === 'Health'
                                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                                    : act.category === 'Breeding'
                                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                                    : act.category === 'Mortality'
                                    ? 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700'
                                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                }`}
                              >
                                {act.category}
                              </span>
                              {timeStr && (
                                <span className="text-[11px] font-medium text-stone-400 flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {timeStr}
                                </span>
                              )}
                            </div>

                            <p className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100 mt-1 leading-snug">
                              {formatVetActionDisplay(act.action)}
                            </p>

                            {act.details && (
                              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-1">
                                {act.details}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PAGE 2: GOATS (Strictly Clinical Conditions: Under Observation, Under Treatment, Quarantine, Critical, Pregnant) */}
        {/* ========================================================= */}
        {activeTab === 'goats' && (
          <div className="space-y-4">
            {selectedGoatProfile ? (
              /* Single Goat Clinical Dossier */
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setSelectedGoatProfile(null)}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1 cursor-pointer"
                  >
                    ← Back to Clinical Herd
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHealthTag(selectedGoatProfile.tag_number);
                      setActiveRecordAction('health');
                      setActiveTab('record');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Treat This Goat
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 dark:border-stone-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
                        #{selectedGoatProfile.tag_number}
                      </h2>
                      <span className="text-xs font-bold text-stone-600 dark:text-stone-300">
                        Group {selectedGoatProfile.group || 'General'}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {selectedGoatProfile.breed} · {selectedGoatProfile.gender} · Born {selectedGoatProfile.dob}
                    </p>
                  </div>
                  <div className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 self-start">
                    Status: {selectedGoatProfile.status || 'Active'}
                  </div>
                </div>

                {/* Withdrawal period banner if active */}
                {selectedGoatProfile.withdrawal_expiry && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>
                      Active Drug Withdrawal Hold in effect until{' '}
                      <strong>{selectedGoatProfile.withdrawal_expiry}</strong>. Not cleared for slaughter or commercial sale.
                    </span>
                  </div>
                )}

                {/* Lifetime Health Dossier */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                    Lifetime Health &amp; Treatment Dossier ({selectedGoatHealthHistory.length})
                  </h4>

                  {selectedGoatHealthHistory.length === 0 ? (
                    <p className="text-xs text-stone-500 p-3 bg-stone-50 dark:bg-stone-800/40 rounded-xl">
                      No prior clinical treatments recorded for this animal.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedGoatHealthHistory.map(rec => (
                        <div
                          key={rec.id}
                          className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-stone-800 dark:text-stone-200">
                              {rec.type || rec.checkup_type || 'Examination'} —{' '}
                              {rec.diagnosis || rec.condition || 'General Checkup'}
                            </span>
                            <span className="text-stone-400">{rec.date || rec.checkup_date}</span>
                          </div>
                          <p className="text-stone-600 dark:text-stone-400">
                            Rx: <strong>{rec.treatment}</strong> · Status: {rec.status}
                          </p>
                          {rec.notes && <p className="text-stone-500 italic">{rec.notes}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Clinical Herd List (Filtered strictly to non-active/non-sold: observation, treatment, quarantine, critical, pregnant) */
              <div className="space-y-3">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search clinical herd by tag #, name, breed, or condition..."
                    value={goatSearchQuery}
                    onChange={e => setGoatSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  />
                </div>

                {/* Condition Pills: strictly the requested conditions */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setClinicalConditionFilter('ALL')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer shrink-0 ${
                      clinicalConditionFilter === 'ALL'
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
                    }`}
                  >
                    All Special Cases ({clinicalHerd.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setClinicalConditionFilter('Critical')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer shrink-0 ${
                      clinicalConditionFilter === 'Critical'
                        ? 'bg-rose-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-stone-900 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60'
                    }`}
                  >
                    Critical ({clinicalCounts.critical})
                  </button>
                  <button
                    type="button"
                    onClick={() => setClinicalConditionFilter('Under Observation')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer shrink-0 ${
                      clinicalConditionFilter === 'Under Observation'
                        ? 'bg-amber-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-stone-900 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-900/60'
                    }`}
                  >
                    Under Observation ({clinicalCounts.observation})
                  </button>
                  <button
                    type="button"
                    onClick={() => setClinicalConditionFilter('Under Treatment')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer shrink-0 ${
                      clinicalConditionFilter === 'Under Treatment'
                        ? 'bg-purple-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-stone-900 text-purple-700 dark:text-purple-400 border border-purple-200 dark:border-purple-900/60'
                    }`}
                  >
                    Under Treatment ({clinicalCounts.treatment})
                  </button>
                  <button
                    type="button"
                    onClick={() => setClinicalConditionFilter('Quarantine')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer shrink-0 ${
                      clinicalConditionFilter === 'Quarantine'
                        ? 'bg-amber-700 text-white shadow-2xs'
                        : 'bg-white dark:bg-stone-900 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                    }`}
                  >
                    Quarantine ({clinicalCounts.quarantine})
                  </button>
                  <button
                    type="button"
                    onClick={() => setClinicalConditionFilter('Pregnant')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition-colors cursor-pointer shrink-0 ${
                      clinicalConditionFilter === 'Pregnant'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'bg-white dark:bg-stone-900 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900/60'
                    }`}
                  >
                    Pregnant ({clinicalCounts.pregnant})
                  </button>
                </div>

                {filteredClinicalGoats.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 space-y-2">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-1" />
                    <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">
                      No Animals Under Selected Condition
                    </p>
                    <p className="text-xs text-stone-500 max-w-sm mx-auto">
                      All routine active herd members are healthy. Non-routine animals (observation, treatment, quarantine, critical, pregnant) will show up here.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {filteredClinicalGoats.map(goat => {
                      const st = (goat.status || '').toLowerCase();
                      const isCrit = st === 'critical' || goat.awaiting_vet_confirmation;
                      const isObs = st === 'observation' || st === 'under observation';
                      const isTreat = st === 'under treatment' || st === 'treatment' || st === 'sick';
                      const isQuar = st === 'quarantine';
                      const isPreg = st === 'pregnant';

                      return (
                        <div
                          key={goat.id}
                          onClick={() => setSelectedGoatProfile(goat)}
                          className={`p-3.5 bg-white dark:bg-stone-900 rounded-2xl border shadow-2xs hover:border-blue-500 cursor-pointer transition-all flex items-center justify-between ${
                            isCrit
                              ? 'border-rose-300 dark:border-rose-800/80'
                              : isObs
                              ? 'border-amber-300 dark:border-amber-800/80'
                              : isTreat
                              ? 'border-purple-300 dark:border-purple-800/80'
                              : isQuar
                              ? 'border-orange-300 dark:border-orange-800/80'
                              : 'border-emerald-300 dark:border-emerald-800/80'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-sm text-stone-900 dark:text-stone-100 font-mono">
                                #{goat.tag_number}
                              </span>
                              {goat.name && (
                                <span className="text-xs text-stone-500 truncate">
                                  ({goat.name})
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                  isCrit
                                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                    : isObs
                                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                    : isTreat
                                    ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                                    : isQuar
                                    ? 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300'
                                    : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                {goat.status}
                              </span>
                              <span className="text-[11px] text-stone-500">
                                {goat.breed} · {goat.gender}
                              </span>
                            </div>
                            {goat.notes && (
                              <p className="text-[11px] text-stone-500 truncate mt-1">
                                {goat.notes}
                              </p>
                            )}
                          </div>
                          <ChevronRight className="w-4 h-4 text-stone-400 shrink-0 ml-2" />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PAGE 3: RECORD (7 Veterinary Clinical Actions - Horizontal Alignment) */}
        {/* ========================================================= */}
        {activeTab === 'record' && (
          <div className="space-y-4">
            {/* Horizontal Record Action Selector Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              {[
                { id: 'health', label: 'Log Health Event' },
                { id: 'ultrasound', label: 'Pregnancy Ultrasound' },
                { id: 'buck_check', label: 'Buck BSE Exam' },
                { id: 'confirm_death', label: 'Certify Death' },
                { id: 'clear_sale', label: 'Clear for Sale' },
                { id: 'pharmacy', label: 'Pharmacy FEFO' },
                { id: 'expense', label: 'Log Expense' },
              ].map(action => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => setActiveRecordAction(action.id as VetRecordAction)}
                  className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    activeRecordAction === action.id
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-800'
                  }`}
                >
                  {action.label}
                </button>
              ))}
            </div>

            {/* FORM CONTAINERS */}
            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 shadow-2xs">
              {/* 1. LOG HEALTH EVENT */}
              {activeRecordAction === 'health' && (
                <form onSubmit={handleSubmitHealthEvent} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Clinical Examination &amp; Treatment
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Goat Tag # *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. GT-110"
                        value={healthTag}
                        onChange={e => setHealthTag(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Event Type
                      </label>
                      <select
                        value={healthEventType}
                        onChange={e => setHealthEventType(e.target.value as any)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                      >
                        <option value="Illness / Injury">Illness &amp; Treatment</option>
                        <option value="Vaccination">Vaccination (CD&T, Goat Pox)</option>
                        <option value="Deworming (FAMACHA)">Deworming (FAMACHA Check)</option>
                        <option value="Routine Checkup">Routine Clinical Checkup</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Clinical Diagnosis / Reason
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Pneumonia, Coccidiosis, Foot Rot, Mastitis"
                      value={healthDiagnosis}
                      onChange={e => setHealthDiagnosis(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>

                  {/* Pharmacy FEFO picker */}
                  <div className="space-y-2 p-3 bg-stone-50 dark:bg-stone-800/60 rounded-xl border border-stone-200 dark:border-stone-700">
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                      Prescribe Medication (FEFO Stock Deduction)
                    </label>
                    <select
                      value={healthMedicationId}
                      onChange={e => {
                        const medId = e.target.value;
                        setHealthMedicationId(medId);
                        const med = medications.find(m => m.id === medId);
                        if (med) {
                          setHealthWithdrawalDays(med.withdrawal_period_days || 0);
                        }
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                    >
                      <option value="">No Medication / Exam Only</option>
                      {sortedMedications.map(m => {
                        const isExpired =
                          m.expiry_date && new Date(m.expiry_date).getTime() < Date.now();
                        return (
                          <option key={m.id} value={m.id} disabled={Boolean(isExpired)}>
                            {m.name} ({m.quantity} {m.unit} left){' '}
                            {isExpired
                              ? '— [EXPIRED - BLOCKED]'
                              : `— Exp: ${m.expiry_date || 'N/A'}`}
                          </option>
                        );
                      })}
                    </select>

                    {healthMedicationId && (
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                            Dose Administered
                          </label>
                          <input
                            type="number"
                            step="0.5"
                            value={healthMedDose}
                            onChange={e => setHealthMedDose(parseFloat(e.target.value))}
                            className="w-full px-3 py-1.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                            Withdrawal Days
                          </label>
                          <input
                            type="number"
                            value={healthWithdrawalDays}
                            onChange={e => setHealthWithdrawalDays(parseInt(e.target.value, 10))}
                            className="w-full px-3 py-1.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-xs"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Prognosis / Status
                    </label>
                    <select
                      value={healthNewStatus}
                      onChange={e => setHealthNewStatus(e.target.value as any)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                    >
                      <option value="Healthy">Healthy / Fully Resolved</option>
                      <option value="Treated / Recovering">Treated &amp; Recovering</option>
                      <option value="Under observation">Remain Under Close Observation</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Clinical Notes
                    </label>
                    <textarea
                      rows={2}
                      value={healthNotes}
                      onChange={e => setHealthNotes(e.target.value)}
                      placeholder="Symptoms, temperature, respiratory sounds, or progress..."
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Save Clinical Event &amp; Update Herd Status
                  </button>
                </form>
              )}

              {/* 2. PREGNANCY ULTRASOUND */}
              {activeRecordAction === 'ultrasound' && (
                <form onSubmit={handleSubmitUltrasound} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Pregnancy Ultrasound Scan
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Doe Tag # *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GT-045"
                      value={ultrasoundDoeTag}
                      onChange={e => setUltrasoundDoeTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Scan Outcome
                      </label>
                      <select
                        value={ultrasoundResult}
                        onChange={e => setUltrasoundResult(e.target.value as any)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                      >
                        <option value="Pregnant">Pregnant (Confirmed)</option>
                        <option value="Not Pregnant">Open / Not Pregnant (Failed)</option>
                      </select>
                    </div>

                    {ultrasoundResult === 'Pregnant' && (
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Fetus Count
                        </label>
                        <select
                          value={ultrasoundFetuses}
                          onChange={e => setUltrasoundFetuses(e.target.value as any)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                        >
                          <option value="Single">Single (1 Kid)</option>
                          <option value="Twins">Twins (2 Kids)</option>
                          <option value="Triplets">Triplets (3 Kids)</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {ultrasoundResult === 'Pregnant' && (
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Expected Kidding Date
                      </label>
                      <input
                        type="date"
                        value={ultrasoundExpectedDate}
                        onChange={e => setUltrasoundExpectedDate(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Ultrasound Notes
                    </label>
                    <textarea
                      rows={2}
                      value={ultrasoundNotes}
                      onChange={e => setUltrasoundNotes(e.target.value)}
                      placeholder="Heartbeat detected, gestational age, uterine tone..."
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Certify Pregnancy Ultrasound
                  </button>
                </form>
              )}

              {/* 3. BUCK BSE EXAM */}
              {activeRecordAction === 'buck_check' && (
                <form onSubmit={handleSubmitBuckCheck} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Buck Breeding Soundness Examination (BSE)
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Buck Tag # *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. BUCK-01"
                      value={buckTag}
                      onChange={e => setBuckTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Readiness
                      </label>
                      <select
                        value={buckReadiness}
                        onChange={e => setBuckReadiness(e.target.value as any)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                      >
                        <option value="Ready">Certified Ready</option>
                        <option value="Conditioning">Needs Conditioning</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Scrotal (cm)
                      </label>
                      <input
                        type="number"
                        value={scrotalSize}
                        onChange={e => setScrotalSize(parseFloat(e.target.value))}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Semen Score
                      </label>
                      <select
                        value={semenScore}
                        onChange={e => setSemenScore(e.target.value as any)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                      >
                        <option value="Excellent">Excellent</option>
                        <option value="Good">Good</option>
                        <option value="Fair">Fair</option>
                        <option value="Poor">Poor</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      BSE Clinical Findings
                    </label>
                    <textarea
                      rows={2}
                      value={buckNotes}
                      onChange={e => setBuckNotes(e.target.value)}
                      placeholder="Libido, testicular symmetry, leg soundness, penile condition..."
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Certify Buck BSE Soundness
                  </button>
                </form>
              )}

              {/* 4. CONFIRM DEATH & AUTOPSY */}
              {activeRecordAction === 'confirm_death' && (
                <form onSubmit={handleSubmitConfirmDeath} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <Skull className="w-5 h-5 text-rose-600" />
                    <span>Mortality Certification &amp; Autopsy</span>
                  </h3>

                  <div className="p-3 bg-stone-50 dark:bg-stone-800 rounded-xl border border-stone-200 dark:border-stone-700">
                    <label className="flex items-center gap-2 text-xs font-bold text-stone-800 dark:text-stone-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isFalseAlarm}
                        onChange={e => setIsFalseAlarm(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                      />
                      <span>False Alarm / Animal is Alive &amp; Healthy</span>
                    </label>
                    <p className="text-[11px] text-stone-500 mt-1 pl-6">
                      Check this if staff mistakenly reported this goat as dead. This will return the goat to active status.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Goat Tag # *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GT-088"
                      value={deathTag}
                      onChange={e => setDeathTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>

                  {!isFalseAlarm && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                            Primary Cause of Death
                          </label>
                          <select
                            value={deathCause}
                            onChange={e => setDeathCause(e.target.value)}
                            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                          >
                            <option value="Enterotoxemia (Pulpy Kidney)">Enterotoxemia (Pulpy Kidney)</option>
                            <option value="Acute Pneumonia (PPR / Pasteurellosis)">Acute Pneumonia</option>
                            <option value="Coccidiosis / Severe Diarrhea">Coccidiosis / Enteritis</option>
                            <option value="Severe Haemonchosis (Barber's Pole)">Haemonchosis / Anemia</option>
                            <option value="Dystocia / Kidding Complications">Kidding Complications</option>
                            <option value="Bloat / Ruminal Tympany">Bloat / Acidosis</option>
                            <option value="Predation / Trauma">Predation / Trauma</option>
                            <option value="Unknown / Other">Other (Specify below)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                            Date of Death
                          </label>
                          <input
                            type="date"
                            value={deathDate}
                            onChange={e => setDeathDate(e.target.value)}
                            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                          />
                        </div>
                      </div>

                      {deathCause === 'Unknown / Other' && (
                        <div>
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                            Specific Cause
                          </label>
                          <input
                            type="text"
                            placeholder="Specify diagnosed cause..."
                            value={customDeathCause}
                            onChange={e => setCustomDeathCause(e.target.value)}
                            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Autopsy &amp; Necropsy Findings
                        </label>
                        <textarea
                          rows={2}
                          value={necropsyFindings}
                          onChange={e => setNecropsyFindings(e.target.value)}
                          placeholder="Gross lesions, mucosal examination, pulmonary congestion, organ pathology..."
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    {isFalseAlarm ? 'Clear False Alarm & Return to Herd' : 'Certify Post-Mortem & Update Mortality Rate'}
                  </button>
                </form>
              )}

              {/* 5. CLEAR FOR SALE */}
              {activeRecordAction === 'clear_sale' && (
                <form onSubmit={handleSubmitClearForSale} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
                    <BadgeCheck className="w-5 h-5 text-emerald-600" />
                    <span>Clear Animal for Commercial Sale</span>
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Goat Tag # *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GT-012"
                      value={saleClearTag}
                      onChange={e => setSaleClearTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Biosecurity &amp; Health Clearance Notes
                    </label>
                    <textarea
                      rows={2}
                      value={saleClearNotes}
                      onChange={e => setSaleClearNotes(e.target.value)}
                      placeholder="Free of contagious disease, drug withdrawal period satisfied, general body condition..."
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Certify Biosecurity Clearance for Sale
                  </button>
                </form>
              )}

              {/* 6. PHARMACY FEFO */}
              {activeRecordAction === 'pharmacy' && (
                <div className="space-y-3 max-w-2xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Pharmacy FEFO Inventory
                      </h3>
                      <p className="text-xs text-stone-500">
                        First-Expiry-First-Out clinical drug stock
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    {sortedMedications.map(med => {
                      const isExpired =
                        med.expiry_date && new Date(med.expiry_date).getTime() < Date.now();
                      const daysLeft = med.expiry_date
                        ? Math.round(
                            (new Date(med.expiry_date).getTime() - Date.now()) / 86400000
                          )
                        : null;

                      return (
                        <div
                          key={med.id}
                          className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-stone-900 dark:text-stone-100">
                                {med.name}
                              </span>
                              <span className="text-stone-500 font-mono">
                                {med.quantity} {med.unit}
                              </span>
                              {isExpired ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                                  EXPIRED
                                </span>
                              ) : daysLeft && daysLeft <= 30 ? (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                  Expiring in {daysLeft}d
                                </span>
                              ) : null}
                            </div>
                            <p className="text-stone-500 mt-0.5">
                              Batch: {med.batch_number || 'N/A'} • Exp: {med.expiry_date || 'N/A'} •
                              Withdrawal: {med.withdrawal_period_days || 0} days
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setHealthMedicationId(med.id);
                              setActiveRecordAction('health');
                            }}
                            disabled={Boolean(isExpired)}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white font-bold text-xs cursor-pointer shrink-0"
                          >
                            Prescribe
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 7. VET EXPENSE */}
              {activeRecordAction === 'expense' && (
                <form onSubmit={handleSubmitVetExpense} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Clinical Consumables Expense
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Expense Amount ({currency}) *
                    </label>
                    <input
                      type="number"
                      required
                      value={expenseAmount}
                      onChange={e => setExpenseAmount(parseFloat(e.target.value))}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Description / Consumables
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 5x Oxytetracycline 20%, 10x 10ml syringes"
                      value={expenseTitle}
                      onChange={e => setExpenseTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Submit Clinical Cost for Owner Approval
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PAGE 4: QUARANTINE / ALERTS (Biosecurity Unit Protocols & Notifications) */}
        {/* ========================================================= */}
        {activeTab === 'alerts' && (
          <div className="space-y-5">
            {/* 1. QUARANTINE PROTOCOLS SECTION */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-bold text-xs uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Quarantine Unit Protocols ({quarantineGoats.length})</span>
                </div>
                <span className="text-[11px] text-stone-400">
                  Day 3, 7, 14, 30 Biosecurity Gates
                </span>
              </div>

              {quarantineGoats.length === 0 ? (
                <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
                  <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                  <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">
                    No Quarantine Cases Active
                  </p>
                  <p className="text-xs text-stone-500 mt-0.5">
                    All animals have cleared biosecurity inspection and are in routine herd pens.
                  </p>
                </div>
              ) : (
                quarantineGoats.map(goat => {
                  const routines = goat.quarantine_routines || [];
                  const day3 = routines.find(
                    r => r.dayOffset === 3 || r.name.toLowerCase().includes('screen')
                  );
                  const day7 = routines.find(
                    r => r.dayOffset === 7 || r.name.toLowerCase().includes('cd&t')
                  );
                  const day14 = routines.find(
                    r => r.dayOffset === 14 || r.name.toLowerCase().includes('famacha')
                  );
                  const day30 = routines.find(
                    r => r.dayOffset === 30 || r.name.toLowerCase().includes('final')
                  );

                  return (
                    <div
                      key={goat.id}
                      className="p-4 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="text-xs font-bold text-blue-700 dark:text-blue-400">
                            Goat #{goat.tag_number}
                          </span>
                          <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                            {goat.name || goat.breed} · Group {goat.group || 'Quarantine'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setHealthTag(goat.tag_number);
                            setActiveRecordAction('health');
                            setActiveTab('record');
                          }}
                          className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          Open Clinical Form →
                        </button>
                      </div>

                      {/* 4 Vet Health Gates */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-stone-100 dark:border-stone-800">
                        {/* Day 3 */}
                        <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-stone-800 dark:text-stone-200">
                              Day 3 Screening
                            </p>
                            <p className="text-[11px] text-stone-500">TPR, lungs &amp; mucosal exam</p>
                          </div>
                          {day3?.completed ? (
                            <span className="text-xs font-bold text-blue-600 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> Certified
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleCompleteVetRoutine(
                                  goat.tag_number,
                                  day3?.id || 'day-3',
                                  'Day 3 Screening'
                                )
                              }
                              className="px-2.5 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                            >
                              Certify
                            </button>
                          )}
                        </div>

                        {/* Day 7 */}
                        <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-stone-800 dark:text-stone-200">
                              Day 7 CD&amp;T Vaccine
                            </p>
                            <p className="text-[11px] text-stone-500">Clostridial &amp; Tetanus toxoid</p>
                          </div>
                          {day7?.completed ? (
                            <span className="text-xs font-bold text-blue-600 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> Injected
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleCompleteVetRoutine(
                                  goat.tag_number,
                                  day7?.id || 'day-7',
                                  'Day 7 CD&T Vaccine'
                                )
                              }
                              className="px-2.5 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                            >
                              Administer
                            </button>
                          )}
                        </div>

                        {/* Day 14 */}
                        <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-stone-800 dark:text-stone-200">
                              Day 14 FAMACHA
                            </p>
                            <p className="text-[11px] text-stone-500">Haemonchus anemia mucosal check</p>
                          </div>
                          {day14?.completed ? (
                            <span className="text-xs font-bold text-blue-600 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> Scored
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleCompleteVetRoutine(
                                  goat.tag_number,
                                  day14?.id || 'day-14',
                                  'Day 14 FAMACHA'
                                )
                              }
                              className="px-2.5 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                            >
                              Check
                            </button>
                          )}
                        </div>

                        {/* Day 30 */}
                        <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-stone-800 dark:text-stone-200">
                              Day 30 Final Clearance
                            </p>
                            <p className="text-[11px] text-stone-500">Release biosecurity certificate</p>
                          </div>
                          {day30?.completed ? (
                            <span className="text-xs font-bold text-blue-600 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> Cleared
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                handleCompleteVetRoutine(
                                  goat.tag_number,
                                  day30?.id || 'day-30',
                                  'Day 30 Final Clearance'
                                )
                              }
                              className="px-2.5 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 2. BIOSECURITY & PHARMACY NOTIFICATIONS */}
            <div className="space-y-3 pt-3 border-t border-stone-200 dark:border-stone-800">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span className="font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
                  Biosecurity &amp; Pharmacy Alerts ({activeAlerts.length})
                </span>
                {activeAlerts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setDismissedAlerts(alertsList.map(a => a.id))}
                    className="font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    Mark All Read
                  </button>
                )}
              </div>

              {activeAlerts.length === 0 ? (
                <div className="p-6 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 text-xs text-stone-500">
                  <CheckCircle2 className="w-8 h-8 text-blue-600 mx-auto mb-1.5" />
                  <p className="font-bold text-stone-800 dark:text-stone-200">
                    No Pending Clinical Alerts
                  </p>
                  <p className="mt-0.5">Pharmacy stock and clinical cases are in good standing.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {activeAlerts.map(alert => (
                    <div
                      key={alert.id}
                      className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold uppercase text-stone-400">
                            {alert.category}
                          </span>
                          {alert.urgency === 'high' && (
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/50 px-1.5 py-0.5 rounded">
                              Action
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate mt-0.5">
                          {alert.title}
                        </p>
                        <p className="text-xs text-stone-500 line-clamp-1 mt-0.5">{alert.desc}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDismissedAlerts(prev => [...prev, alert.id])}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 transition-colors shrink-0"
                      >
                        Acknowledge
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (4 Pages: Tasks, Goats, Record, Quarantine) */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#181a19]/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 py-2 px-3 flex items-center justify-around shadow-lg">
        <button
          type="button"
          onClick={() => setActiveTab('tasks')}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'tasks' ? 'text-blue-600 dark:text-blue-400' : 'text-stone-500'
          }`}
        >
          <CalendarCheck className="w-5 h-5" />
          <span>Tasks</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('goats');
            setSelectedGoatProfile(null);
          }}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'goats' ? 'text-blue-600 dark:text-blue-400' : 'text-stone-500'
          }`}
        >
          <Search className="w-5 h-5" />
          <span>Goats</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('record')}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'record' ? 'text-blue-600 dark:text-blue-400' : 'text-stone-500'
          }`}
        >
          <PlusCircle className="w-5 h-5" />
          <span>Record</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          className={`relative flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'alerts' ? 'text-blue-600 dark:text-blue-400' : 'text-stone-500'
          }`}
        >
          <ShieldCheck className="w-5 h-5" />
          <span>Quarantine</span>
          {quarantineGoats.length + activeAlerts.length > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] flex items-center justify-center font-bold">
              {quarantineGoats.length + activeAlerts.length}
            </span>
          )}
        </button>
      </nav>
    </div>
  );
};
