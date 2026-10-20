import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useUnits } from '../context/UnitsContext';
import { GoatRecord, QuarantineRoutineItem, MedicationRecord, HealthRecord } from '../types';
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
  } = useFarm();

  const { showToast } = useToast();
  const { currency } = useUnits();

  // 4 Core Main Navigation Pages
  type VetTab = 'today' | 'goats' | 'record' | 'alerts';
  const [activeTab, setActiveTab] = useState<VetTab>('today');

  // Sub-pages in "Today"
  const [todaySubTab, setTodaySubTab] = useState<'cases' | 'quarantine'>('cases');

  // Sub-page in "Goats": selected goat profile for clinical inspection
  const [selectedGoatProfile, setSelectedGoatProfile] = useState<GoatRecord | null>(null);
  const [goatSearchQuery, setGoatSearchQuery] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('ALL');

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
  // 1. TODAY DATA: Clinical Cases, Scheduled Ultrasounds & Vaccines
  // -------------------------------------------------------------
  const clinicalCases = useMemo(() => {
    return farmTasks.filter(t => {
      if (t.is_completed) return false;
      const cat = (t.category || '').toLowerCase();
      const title = (t.title || '').toLowerCase();
      return (
        cat === 'health' ||
        cat === 'quarantine' ||
        title.includes('exam') ||
        title.includes('sick') ||
        title.includes('ultrasound') ||
        title.includes('vaccin') ||
        title.includes('soundness') ||
        title.includes('death')
      );
    });
  }, [farmTasks]);

  // Quarantine Goats with Vet-actionable routines (Day 3, 7, 14, 30)
  const quarantineGoats = useMemo(() => {
    return goats.filter(g => g.status === 'Quarantine');
  }, [goats]);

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
  // 2. GOATS: Search and Clinical History (Price Blind)
  // -------------------------------------------------------------
  const [clinicalFilter, setClinicalFilter] = useState<"ATTENTION" | "ALL" | "Quarantine" | "Under Treatment" | "Critical" | "Observation" | "Deceased">("ATTENTION");

  const attentionCount = useMemo(() => goats.filter(g => g.status !== "Sold" && (g.status || "Active").toLowerCase() !== "active").length, [goats]);
  const quarantineCount = useMemo(() => goats.filter(g => g.status === "Quarantine").length, [goats]);
  const treatmentCount = useMemo(() => goats.filter(g => g.status === "Under Treatment").length, [goats]);
  const criticalCount = useMemo(() => goats.filter(g => g.status === "Critical").length, [goats]);
  const observationCount = useMemo(() => goats.filter(g => g.status === "Observation").length, [goats]);
  const deceasedCount = useMemo(() => goats.filter(g => g.status === "Deceased" || g.status === "Dead" || g.status === "Awaiting Vet").length, [goats]);
  // Vet Goats: Exclude Sold goats, and prominently highlight clinical cases (Quarantine, Deceased, Observation, Under Treatment, Critical, Awaiting Vet)
  const filteredGoats = useMemo(() => {
    return goats.filter(g => {
      if (g.status === "Sold") return false;
      const cleanQ = goatSearchQuery.trim().toLowerCase();
      const matchSearch =
        !cleanQ ||
        g.tag_number.toLowerCase().includes(cleanQ) ||
        (g.name && g.name.toLowerCase().includes(cleanQ)) ||
        (g.breed && g.breed.toLowerCase().includes(cleanQ)) ||
        (g.status && g.status.toLowerCase().includes(cleanQ));
      const matchGroup = selectedGroupFilter === "ALL" || (g.group || "").toUpperCase() === selectedGroupFilter;
      if (!matchSearch || !matchGroup) return false;

      const st = (g.status || "Active").toLowerCase();
      if (clinicalFilter === "ATTENTION") {
        return st !== "active";
      }
      if (clinicalFilter === "ALL") {
        return true;
      }
      if (clinicalFilter === "Deceased") {
        return st === "deceased" || st === "dead" || st === "awaiting vet";
      }
      return st === clinicalFilter.toLowerCase();
    }).sort((a, b) => {
      const isPriority = (st?: string) => {
        if (!st) return 0;
        const s = st.toLowerCase();
        if (s.includes("critical") || s.includes("awaiting vet") || s.includes("quarantine")) return 3;
        if (s.includes("treatment") || s.includes("observation") || s.includes("dead") || s.includes("deceased") || s.includes("sick")) return 2;
        return 1;
      };
      return isPriority(b.status) - isPriority(a.status);
    });
  }, [goats, goatSearchQuery, selectedGroupFilter, clinicalFilter]);

  const selectedGoatHealthHistory = useMemo(() => {
    if (!selectedGoatProfile) return [];
    const cleanTag = selectedGoatProfile.tag_number.toUpperCase();
    return health.filter(h => h.goat_id === selectedGoatProfile.id || (h.notes && h.notes.includes(cleanTag)));
  }, [selectedGoatProfile, health]);

  // -------------------------------------------------------------
  // 3. RECORD FORMS STATE
  // -------------------------------------------------------------
  // A. Log Health Event Form
  const [healthTag, setHealthTag] = useState('');
  const [healthEventType, setHealthEventType] = useState<'Routine Checkup' | 'Vaccination' | 'Deworming (FAMACHA)' | 'Illness / Injury'>('Illness / Injury');
  const [healthDiagnosis, setHealthDiagnosis] = useState('');
  const [healthMedicationId, setHealthMedicationId] = useState('');
  const [healthMedDose, setHealthMedDose] = useState<number>(2);
  const [healthMedUnit, setHealthMedUnit] = useState<string>('ml');
  const [healthWithdrawalDays, setHealthWithdrawalDays] = useState<number>(0);
  const [healthNewStatus, setHealthNewStatus] = useState<'Healthy' | 'Under observation' | 'Treated / Recovering'>('Treated / Recovering');
  const [healthNotes, setHealthNotes] = useState('');

  // B. Pregnancy Ultrasound Form
  const [ultrasoundDoeTag, setUltrasoundDoeTag] = useState('');
  const [ultrasoundResult, setUltrasoundResult] = useState<'Pregnant' | 'Not Pregnant'>('Pregnant');
  const [ultrasoundFetuses, setUltrasoundFetuses] = useState<'Single' | 'Twins' | 'Triplets'>('Twins');
  const [ultrasoundExpectedDate, setUltrasoundExpectedDate] = useState(
    new Date(Date.now() + 100 * 86400000).toISOString().split('T')[0]
  );
  const [ultrasoundNotes, setUltrasoundNotes] = useState('');

  // C. Buck Breeding Soundness Check Form
  const [buckTag, setBuckTag] = useState('');
  const [buckReadiness, setBuckReadiness] = useState<'Ready' | 'Conditioning'>('Ready');
  const [scrotalSize, setScrotalSize] = useState<number>(32);
  const [semenScore, setSemenScore] = useState<'Excellent' | 'Good' | 'Fair' | 'Poor'>('Good');
  const [buckNotes, setBuckNotes] = useState('');

  // D. Confirm Death Form (Necropsy & Cause Certification)
  const [deathTag, setDeathTag] = useState('');
  const [isFalseAlarm, setIsFalseAlarm] = useState(false);
  const [deathCause, setDeathCause] = useState('Enterotoxemia (Pulpy Kidney)');
  const [customDeathCause, setCustomDeathCause] = useState('');
  const [deathDate, setDeathDate] = useState(todayStr);
  const [necropsyFindings, setNecropsyFindings] = useState('');

  // E. Clear for Sale Form (Biosecurity & Withdrawal Hold Verification)
  const [saleClearTag, setSaleClearTag] = useState('');
  const [saleClearNotes, setSaleClearNotes] = useState('');

  // F. Vet Expense Form
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState<number>(0);

  // Pharmacy FEFO (First-Expiry-First-Out)
  const sortedMedications = useMemo(() => {
    return [...medications].sort((a, b) => {
      const expA = a.expiry_date ? new Date(a.expiry_date).getTime() : Infinity;
      const expB = b.expiry_date ? new Date(b.expiry_date).getTime() : Infinity;
      return expA - expB;
    });
  }, [medications]);

  // Does awaiting ultrasound
  const doesAwaitingUltrasound = useMemo(() => {
    return breeding.filter(b => b.status === 'Active' && b.conception_status === 'Pending');
  }, [breeding]);

  // Goats flagged Awaiting Vet
  const goatsAwaitingVetDeath = useMemo(() => {
    return goats.filter(g => g.status === 'Awaiting Vet' || g.awaiting_vet_confirmation);
  }, [goats]);

  // -------------------------------------------------------------
  // RECORD SUBMISSIONS HANDLERS
  // -------------------------------------------------------------

  // 1. Submit Health Event (Checkup, CD&T, FAMACHA, Illness & Rx)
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
          // Deduct from pharmacy stock
          const newQty = Math.max(0, drug.quantity - healthMedDose);
          await updateMedication(drug.id, { quantity: newQty });
        }
      }

      // Calculate drug withdrawal hold
      let withdrawalDate: string | undefined = undefined;
      if (healthWithdrawalDays > 0) {
        withdrawalDate = new Date(Date.now() + healthWithdrawalDays * 86400000).toISOString().split('T')[0];
      }

      // Save clinical health record
      await addHealth({
        goat_id: goat.id,
        condition: healthDiagnosis || `${healthEventType} conducted by Dr. ${vetName}`,
        treatment: drugName ? `${drugName} (${healthMedDose} ${healthMedUnit})` : 'Clinical Examination',
        checkup_date: todayStr,
        checkup_type: healthEventType === 'Vaccination' ? 'Vaccination' : healthEventType === 'Deworming (FAMACHA)' ? 'Deworming' : healthEventType === 'Routine Checkup' ? 'Routine' : 'Illness',
        status: healthNewStatus === 'Healthy' ? 'Healthy' : healthNewStatus === 'Under observation' ? 'Observation' : 'Under Treatment',
        vet_name: vetName,
        notes: `${healthNotes}. Withdrawal hold: ${healthWithdrawalDays} days (until ${withdrawalDate || 'N/A'}).`,
        date: todayStr,
        type: healthEventType,
        diagnosis: healthDiagnosis || `${healthEventType} conducted by Dr. ${vetName}`,
      });

      // Update goat status & withdrawal expiry
      await updateGoat(goat.id, {
        status: healthNewStatus === 'Healthy' ? 'Active' : (healthNewStatus as any),
        withdrawal_expiry: withdrawalDate,
        cleared_for_sale: false, // Reset clearance on medication
      });

      // Close matching clinical task if any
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
      setActiveTab('today');
    } catch {
      showToast('Failed to record clinical event', 'error');
    }
  };

  // 2. Submit Pregnancy Ultrasound Scan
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
        // Update breeding record: Confirmed
        if (matchBreeding) {
          await updateBreeding(matchBreeding.id, {
            conception_status: 'Confirmed',
            expected_birth: ultrasoundExpectedDate,
            confirmation_date: todayStr,
            notes: `Ultrasound confirmed: ${ultrasoundFetuses} (${ultrasoundNotes}) by ${vetName}`,
          });
        }
        // Update goat status to Pregnant
        const goat = goats.find(g => g.tag_number.toUpperCase() === cleanDoe);
        if (goat) {
          await updateGoat(goat.id, { status: 'Pregnant' });
        }
        showToast(`Doe #${cleanDoe} certified Pregnant (${ultrasoundFetuses})!`, 'success');
      } else {
        // Failed conception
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

      // Close ultrasound task
      const matchTask = farmTasks.find(
        t => !t.is_completed && t.title.toLowerCase().includes('ultrasound') && t.tag?.toUpperCase() === cleanDoe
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
      setActiveTab('today');
    } catch {
      showToast('Failed to record ultrasound', 'error');
    }
  };

  // 3. Submit Buck Breeding Soundness Check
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

      // Update goat record
      const goat = goats.find(g => g.tag_number.toUpperCase() === cleanBuck);
      if (goat) {
        await updateGoat(goat.id, {
          scrotal_circumference_cm: scrotalSize,
          buck_conditioning_status: buckReadiness === 'Ready' ? 'Ready' : 'In Progress',
        });
      }

      // Close task
      const matchTask = farmTasks.find(
        t => !t.is_completed && t.title.toLowerCase().includes('soundness') && t.tag?.toUpperCase() === cleanBuck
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
      setActiveTab('today');
    } catch {
      showToast('Failed to update buck readiness', 'error');
    }
  };

  // 4. Submit Death Confirmation (Necropsy / False Alarm)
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
        // Not dead: False alarm! Return goat to active herd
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
        // Confirmed Dead: Autopsy & certification
        const cause = customDeathCause.trim() || deathCause;
        await addMortality({
          goat_id: goat.id,
          goat_name: goat.name,
          breed: goat.breed,
          gender: goat.gender,
          death_date: deathDate,
          death_cause: cause,
          death_examiner: vetName,
          death_notes: necropsyFindings || 'Clinical cause certified post-mortem by veterinary officer.',
        });

        // Close verification task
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

        showToast(`Death confirmed for #${cleanTag}. Herd census and mortality rate updated.`, 'success');
      }

      setDeathTag('');
      setNecropsyFindings('');
      setActiveTab('today');
    } catch {
      showToast('Failed to process mortality certification', 'error');
    }
  };

  // 5. Submit Clear for Sale (Biosecurity & Withdrawal Hold Check)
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

    // Check withdrawal period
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
      setActiveTab('today');
    } catch {
      showToast('Failed to clear goat for sale', 'error');
    }
  };

  // 6. Submit Vet Expense (Approval Queue)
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
      setActiveTab('today');
    } catch {
      showToast('Failed to submit expense', 'error');
    }
  };

  // -------------------------------------------------------------
  // 4. ALERTS DATA (New cases, low/expiring drugs, overdue follow-ups)
  // -------------------------------------------------------------
  const alertsList = useMemo(() => {
    const list: Array<{ id: string; title: string; category: string; urgency: 'high' | 'normal'; desc: string; date: string }> = [];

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
    goats.filter(g => g.status === 'Observation').forEach(g => {
      list.push({
        id: `sick-${g.id}`,
        title: `Sick Goat In Observation: #${g.tag_number}`,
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
                <span className="font-semibold text-stone-900 dark:text-stone-100">{farmName || 'Lula Farm'}</span>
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
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 transition-colors"
                title="Return to Owner Administrator View"
              >
                Exit to Owner
              </button>
            )}

            <button
              type="button"
              onClick={logout}
              className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Desktop & Tablet Top Nav Switcher */}
        <div className="hidden sm:flex max-w-6xl mx-auto items-center gap-2 pt-3 mt-1 border-t border-stone-100 dark:border-stone-800/80">
          <button
            type="button"
            onClick={() => setActiveTab('today')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'today'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>Today ({clinicalCases.length})</span>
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
            <span>Clinical Dossier</span>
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
            <span>Clinical Event</span>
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
            <Bell className="w-4 h-4" />
            <span>Alerts ({activeAlerts.length})</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 py-5">
        {/* ========================================================= */}
        {/* PAGE 1: TODAY (Clinical Cases & Quarantine Protocols) */}
        {/* ========================================================= */}
        {activeTab === 'today' && (
          <div className="space-y-4">
            {/* Sub-tab segmented control */}
            <div className="flex items-center gap-1.5 p-1 bg-stone-200/70 dark:bg-stone-800 rounded-xl max-w-sm">
              <button
                type="button"
                onClick={() => setTodaySubTab('cases')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                  todaySubTab === 'cases'
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                Clinical Cases ({clinicalCases.length})
              </button>
              <button
                type="button"
                onClick={() => setTodaySubTab('quarantine')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                  todaySubTab === 'quarantine'
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                Quarantine Protocols ({quarantineGoats.length})
              </button>
            </div>

            {todaySubTab === 'cases' ? (
              <div className="space-y-3">
                {/* Pending Mortality Certifications reported by Staff */}
                {goatsAwaitingVetDeath.length > 0 && (
                  <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                        <Skull className="w-4 h-4" />
                        <span>Pending Mortality Verification & Autopsy ({goatsAwaitingVetDeath.length})</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {goatsAwaitingVetDeath.map(g => (
                        <div key={g.id} className="p-3 bg-white dark:bg-stone-900 rounded-xl border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-stone-900 dark:text-stone-100">#{g.tag_number}</span>
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-bold">Awaiting Certification</span>
                            </div>
                            <p className="text-xs text-stone-500 mt-0.5">
                              Reported by {g.death_reported_by || "Staff"} {g.death_reported_at ? "on " + g.death_reported_at.split("T")[0] : ""}
                              {g.death_sighting_notes ? " • " + g.death_sighting_notes : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setDeathTag(g.tag_number);
                              setActiveRecordAction("confirm_death");
                              setActiveTab("record");
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                          >
                            Certify & Autopsy
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>{clinicalCases.length} pending clinical cases</span>
                  <span>Urgent sick triage, ultrasounds & vaccines</span>
                </div>

                {clinicalCases.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
                    <CheckCircle2 className="w-10 h-10 text-blue-600 mx-auto mb-2" />
                    <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">No Pending Clinical Cases</p>
                    <p className="text-xs text-stone-500 mt-0.5">Herd health status is fully up to date.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {clinicalCases.map(task => (
                      <div
                        key={task.id}
                        className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
                              {task.category}
                            </span>
                            {task.tag && (
                              <span className="text-[11px] font-mono font-bold text-stone-700 dark:text-stone-300">
                                #{task.tag}
                              </span>
                            )}
                            {task.urgency === 'urgent' && (
                              <span className="text-[10px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/50 px-1.5 py-0.5 rounded">
                                Urgent
                              </span>
                            )}
                          </div>
                          <p className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate mt-0.5">
                            {task.title}
                          </p>
                          {task.description && (
                            <p className="text-xs text-stone-500 line-clamp-1 mt-0.5">{task.description}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {task.tag && (
                            <button
                              type="button"
                              onClick={() => {
                                setHealthTag(task.tag || '');
                                setActiveRecordAction('health');
                                setActiveTab('record');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold transition-colors cursor-pointer"
                            >
                              Examine
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleMarkTaskDone(task.id, task.title)}
                            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Done</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Veterinary Quarantine Protocols: Day 3 Screening, Day 7 CD&T, Day 14 FAMACHA, Day 30 Final Assessment */
              <div className="space-y-3">
                {quarantineGoats.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
                    <ShieldCheck className="w-10 h-10 text-blue-600 mx-auto mb-2" />
                    <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">No Quarantine Cases Active</p>
                    <p className="text-xs text-stone-500 mt-0.5">All animals cleared to herd pens.</p>
                  </div>
                ) : (
                  quarantineGoats.map(goat => {
                    const routines = goat.quarantine_routines || [];
                    const day3 = routines.find(r => r.dayOffset === 3 || r.name.toLowerCase().includes('screen'));
                    const day7 = routines.find(r => r.dayOffset === 7 || r.name.toLowerCase().includes('cd&t'));
                    const day14 = routines.find(r => r.dayOffset === 14 || r.name.toLowerCase().includes('famacha'));
                    const day30 = routines.find(r => r.dayOffset === 30 || r.name.toLowerCase().includes('final'));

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
                          {/* Day 3: Clinical Screening */}
                          <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-bold text-stone-800 dark:text-stone-200">Day 3 Screening</p>
                              <p className="text-[11px] text-stone-500">TPR, lungs & mucosal exam</p>
                            </div>
                            {day3?.completed ? (
                              <span className="text-xs font-bold text-blue-600 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Certified
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleCompleteVetRoutine(goat.tag_number, day3?.id || 'day-3', 'Day 3 Screening')}
                                className="px-2.5 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                              >
                                Certify
                              </button>
                            )}
                          </div>

                          {/* Day 7: CD&T Vaccine */}
                          <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-bold text-stone-800 dark:text-stone-200">Day 7 CD&T Vaccine</p>
                              <p className="text-[11px] text-stone-500">Clostridial & Tetanus toxoid</p>
                            </div>
                            {day7?.completed ? (
                              <span className="text-xs font-bold text-blue-600 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Injected
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleCompleteVetRoutine(goat.tag_number, day7?.id || 'day-7', 'Day 7 CD&T Vaccine')}
                                className="px-2.5 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                              >
                                Administer
                              </button>
                            )}
                          </div>

                          {/* Day 14: FAMACHA Scoring */}
                          <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-bold text-stone-800 dark:text-stone-200">Day 14 FAMACHA</p>
                              <p className="text-[11px] text-stone-500">Haemonchus anemia mucosal check</p>
                            </div>
                            {day14?.completed ? (
                              <span className="text-xs font-bold text-blue-600 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Scored
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleCompleteVetRoutine(goat.tag_number, day14?.id || 'day-14', 'Day 14 FAMACHA')}
                                className="px-2.5 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer"
                              >
                                Check
                              </button>
                            )}
                          </div>

                          {/* Day 30: Final Exit Assessment */}
                          <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-bold text-stone-800 dark:text-stone-200">Day 30 Final Clearance</p>
                              <p className="text-[11px] text-stone-500">Release biosecurity certificate</p>
                            </div>
                            {day30?.completed ? (
                              <span className="text-xs font-bold text-blue-600 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Cleared
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleCompleteVetRoutine(goat.tag_number, day30?.id || 'day-30', 'Day 30 Final Clearance')}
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
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PAGE 2: GOATS (Dossier & Full Medical History) */}
        {/* ========================================================= */}
        {activeTab === 'goats' && (
          <div className="space-y-3">
            {selectedGoatProfile ? (
              /* Single Goat Clinical Dossier */
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 shadow-2xs space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setSelectedGoatProfile(null)}
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1 cursor-pointer"
                  >
                    ← Back to Herd Directory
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
                      Active Drug Withdrawal Hold in effect until <strong>{selectedGoatProfile.withdrawal_expiry}</strong>. Not cleared for slaughter or commercial sale.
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
                              {rec.type || rec.checkup_type || 'Examination'} — {rec.diagnosis || rec.condition || 'General Checkup'}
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
              /* Herd Search List */
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search clinical records by tag # (e.g. 110), name or breed..."
                    value={goatSearchQuery}
                    onChange={e => setGoatSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  />
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                  {(['ALL', 'A', 'B', 'C', 'D'] as const).map(grp => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setSelectedGroupFilter(grp)}
                      className={`px-3 py-1 rounded-lg font-bold transition-colors cursor-pointer shrink-0 ${
                        selectedGroupFilter === grp
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
                      }`}
                    >
                      {grp === 'ALL' ? 'All Groups' : `Group ${grp}`}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {filteredGoats.map(goat => (
                    <div
                      key={goat.id}
                      onClick={() => setSelectedGoatProfile(goat)}
                      className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs hover:border-blue-500 cursor-pointer transition-all flex items-center justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm text-stone-900 dark:text-stone-100">
                            #{goat.tag_number}
                          </span>
                          <span className="text-[11px] text-stone-500">· Group {goat.group || 'A'}</span>
                        </div>
                        <p className="text-xs text-stone-500 truncate mt-0.5">
                          {goat.breed} · {goat.gender} · {goat.status || 'Active'}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-stone-400" />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PAGE 3: RECORD (7 Veterinary Sub-pages) */}
        {/* ========================================================= */}
        {activeTab === 'record' && (
          <div className="space-y-4">
            {/* Record Action Selector Bar */}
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
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Goat Tag # *</label>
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
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Event Type</label>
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
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Clinical Diagnosis</label>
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
                        const isExpired = m.expiry_date && new Date(m.expiry_date).getTime() < Date.now();
                        return (
                          <option key={m.id} value={m.id} disabled={Boolean(isExpired)}>
                            {m.name} ({m.quantity} {m.unit} left) {isExpired ? '— [EXPIRED - BLOCKED]' : `— Exp: ${m.expiry_date || 'N/A'}`}
                          </option>
                        );
                      })}
                    </select>

                    {healthMedicationId && (
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <div>
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Dose Administered</label>
                          <input
                            type="number"
                            step="0.5"
                            value={healthMedDose}
                            onChange={e => setHealthMedDose(parseFloat(e.target.value))}
                            className="w-full px-3 py-1.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Withdrawal Days</label>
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
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Prognosis / Status</label>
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

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Save Clinical Event &amp; Deduct Pharmacy Stock
                  </button>
                </form>
              )}

              {/* 2. PREGNANCY ULTRASOUND */}
              {activeRecordAction === 'ultrasound' && (
                <form onSubmit={handleSubmitUltrasound} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Pregnancy Ultrasound Scan (Day 45-60)
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Doe Tag # *</label>
                    <select
                      required
                      value={ultrasoundDoeTag}
                      onChange={e => setUltrasoundDoeTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                    >
                      <option value="">Select Doe awaiting scan...</option>
                      {doesAwaitingUltrasound.map(d => (
                        <option key={d.id} value={d.female_id}>
                          Doe #{d.female_id} (Mated on {d.mating_date})
                        </option>
                      ))}
                      {/* Fallback to any active goat */}
                      {goats.map(g => (
                        <option key={g.id} value={g.tag_number}>
                          Goat #{g.tag_number} ({g.breed})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setUltrasoundResult('Pregnant')}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        ultrasoundResult === 'Pregnant'
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Confirmed Pregnant
                    </button>
                    <button
                      type="button"
                      onClick={() => setUltrasoundResult('Not Pregnant')}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        ultrasoundResult === 'Not Pregnant'
                          ? 'bg-rose-600 text-white shadow-2xs'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Not Pregnant / Open
                    </button>
                  </div>

                  {ultrasoundResult === 'Pregnant' && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Fetus Count</label>
                        <select
                          value={ultrasoundFetuses}
                          onChange={e => setUltrasoundFetuses(e.target.value as any)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                        >
                          <option value="Single">Single Kid</option>
                          <option value="Twins">Twins</option>
                          <option value="Triplets">Triplets</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Expected Kidding Date</label>
                        <input
                          type="date"
                          value={ultrasoundExpectedDate}
                          onChange={e => setUltrasoundExpectedDate(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Save Ultrasound Result &amp; Update Roster
                  </button>
                </form>
              )}

              {/* 3. BUCK BREEDING SOUNDNESS CHECK */}
              {activeRecordAction === 'buck_check' && (
                <form onSubmit={handleSubmitBuckCheck} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Buck Breeding Soundness Exam (BSE)
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Buck Tag # *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GT-B01"
                      value={buckTag}
                      onChange={e => setBuckTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Scrotal Circ (cm)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={scrotalSize}
                        onChange={e => setScrotalSize(parseFloat(e.target.value))}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Semen Motility Score</label>
                      <select
                        value={semenScore}
                        onChange={e => setSemenScore(e.target.value as any)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                      >
                        <option value="Excellent">Excellent (&gt;80% Progressive)</option>
                        <option value="Good">Good (60-80%)</option>
                        <option value="Fair">Fair (40-60%)</option>
                        <option value="Poor">Poor (&lt;40%)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setBuckReadiness('Ready')}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        buckReadiness === 'Ready'
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Certified Ready for Mating
                    </button>
                    <button
                      type="button"
                      onClick={() => setBuckReadiness('Conditioning')}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        buckReadiness === 'Conditioning'
                          ? 'bg-amber-600 text-white shadow-2xs'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Needs More Conditioning
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Save Exam &amp; Update Pre-Breeding Status
                  </button>
                </form>
              )}

              {/* 4. CONFIRM DEATH (NECROPSY / FALSE ALARM) */}
              {activeRecordAction === 'confirm_death' && (
                <form onSubmit={handleSubmitConfirmDeath} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Verify Mortality Sighting (Two-Man Rule)
                  </h3>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Goat Tag # (Flagged Awaiting Vet) *
                    </label>
                    <select
                      required
                      value={deathTag}
                      onChange={e => setDeathTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                    >
                      <option value="">Select Flagged Goat...</option>
                      {goatsAwaitingVetDeath.map(g => (
                        <option key={g.id} value={g.tag_number}>
                          Goat #{g.tag_number} (Flagged by {g.death_reported_by || 'Staff'})
                        </option>
                      ))}
                      {/* Fallback to any goat */}
                      {goats.map(g => (
                        <option key={g.id} value={g.tag_number}>
                          Goat #{g.tag_number} ({g.breed})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setIsFalseAlarm(false)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        !isFalseAlarm
                          ? 'bg-rose-600 text-white shadow-2xs'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Certify Cause of Death
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsFalseAlarm(true)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                        isFalseAlarm
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                      }`}
                    >
                      Mark Not Dead (False Alarm)
                    </button>
                  </div>

                  {!isFalseAlarm ? (
                    <div className="space-y-3 pt-2">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Primary Cause of Death *
                        </label>
                        <select
                          value={deathCause}
                          onChange={e => setDeathCause(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                        >
                          <option value="Enterotoxemia (Pulpy Kidney)">Enterotoxemia (Pulpy Kidney)</option>
                          <option value="Pneumonia / Caprine Respiratory Disease">Pneumonia / CRD</option>
                          <option value="Severe Haemonchosis / Anemia">Severe Haemonchosis / Anemia</option>
                          <option value="Acute Bloat">Acute Bloat</option>
                          <option value="Coccidiosis">Coccidiosis</option>
                          <option value="Dystocia / Kidding Complication">Dystocia / Kidding Complication</option>
                          <option value="Predator Attack">Predator Attack</option>
                          <option value="Other">Other (Specify below)</option>
                        </select>
                        {deathCause === 'Other' && (
                          <input
                            type="text"
                            placeholder="Enter specific cause..."
                            value={customDeathCause}
                            onChange={e => setCustomDeathCause(e.target.value)}
                            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs mt-2"
                          />
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Necropsy / Post-Mortem Findings
                        </label>
                        <textarea
                          rows={2}
                          value={necropsyFindings}
                          onChange={e => setNecropsyFindings(e.target.value)}
                          placeholder="Intestinal hemorrhages, lung consolidation, kidney softening..."
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl text-xs text-emerald-800 dark:text-emerald-300">
                      Tag will be restored to Active herd and staff notification cleared.
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    {isFalseAlarm ? 'Confirm Animal is Alive (Clear Flag)' : 'Confirm Death & Recalculate Mortality'}
                  </button>
                </form>
              )}

              {/* 5. CLEAR FOR SALE */}
              {activeRecordAction === 'clear_sale' && (
                <form onSubmit={handleSubmitClearForSale} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Pre-Sale Biosecurity &amp; Health Clearance
                  </h3>
                  <p className="text-xs text-stone-500">
                    Confirms goat is disease-free, completed quarantine, and passed all pharmaceutical withdrawal periods.
                  </p>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Goat Tag # *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GT-088"
                      value={saleClearTag}
                      onChange={e => setSaleClearTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Certification Notes</label>
                    <input
                      type="text"
                      placeholder="e.g. Body score 3.5, no ectoparasites, clean mucosa"
                      value={saleClearNotes}
                      onChange={e => setSaleClearNotes(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Certify Cleared for Sale
                  </button>
                </form>
              )}

              {/* 6. PHARMACY FEFO LOOKUP */}
              {activeRecordAction === 'pharmacy' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                      Pharmacy Inventory (FEFO Sorting)
                    </h3>
                    <span className="text-xs text-stone-500">Earliest expiry first</span>
                  </div>

                  <div className="space-y-2">
                    {sortedMedications.map(med => {
                      const isExpired = med.expiry_date && new Date(med.expiry_date).getTime() < Date.now();
                      const daysLeft = med.expiry_date
                        ? Math.round((new Date(med.expiry_date).getTime() - Date.now()) / 86400000)
                        : null;

                      return (
                        <div
                          key={med.id}
                          className={`p-3.5 rounded-2xl border shadow-2xs flex items-center justify-between gap-3 ${
                            isExpired
                              ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900'
                              : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800'
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-stone-900 dark:text-stone-100">
                                {med.name}
                              </span>
                              <span className="text-[11px] text-stone-500">· {med.category}</span>
                              {isExpired && (
                                <span className="text-[10px] font-bold text-rose-600 bg-rose-100 dark:bg-rose-900/60 px-1.5 py-0.5 rounded">
                                  EXPIRED (BLOCKED)
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-stone-500 mt-0.5">
                              Batch: <strong>{med.batch_number || 'N/A'}</strong> · Stock: <strong>{med.quantity} {med.unit}</strong> · Withdrawal: {med.withdrawal_period_days || 0}d
                            </p>
                            <p className="text-[11px] text-stone-400">
                              Expiry: {med.expiry_date || 'N/A'} {daysLeft !== null && !isExpired ? `(${daysLeft} days remaining)` : ''}
                            </p>
                          </div>

                          {!isExpired && (
                            <button
                              type="button"
                              onClick={() => {
                                setHealthMedicationId(med.id);
                                setHealthWithdrawalDays(med.withdrawal_period_days || 0);
                                setActiveRecordAction('health');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                            >
                              Use in Treatment
                            </button>
                          )}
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
                    Log Veterinary Costs (Approval Queue)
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
        {/* PAGE 4: ALERTS (Clinical Notifications & Expirations) */}
        {/* ========================================================= */}
        {activeTab === 'alerts' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-stone-500">
              <span>{activeAlerts.length} active clinical notifications</span>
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
              <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
                <CheckCircle2 className="w-10 h-10 text-blue-600 mx-auto mb-2" />
                <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">No Pending Clinical Alerts</p>
                <p className="text-xs text-stone-500 mt-0.5">Pharmacy stock and clinical cases are in good standing.</p>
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
                        <span className="text-[11px] font-bold uppercase text-stone-400">{alert.category}</span>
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
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (4 Pages) */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#181a19]/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 py-2 px-3 flex items-center justify-around shadow-lg">
        <button
          type="button"
          onClick={() => setActiveTab('today')}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'today' ? 'text-blue-600 dark:text-blue-400' : 'text-stone-500'
          }`}
        >
          <CalendarCheck className="w-5 h-5" />
          <span>Today</span>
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
          <Bell className="w-5 h-5" />
          <span>Alerts</span>
          {activeAlerts.length > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] flex items-center justify-center font-bold">
              {activeAlerts.length}
            </span>
          )}
        </button>
      </nav>
    </div>
  );
};
