import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useUnits } from '../context/UnitsContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { GoatRecord, KidGrowthRecord, FarmTaskItem, ExpenseCategory, BreedingRecord } from '../types';
import {
  Search,
  PlusCircle,
  Bell,
  CheckCircle2,
  Clock,
  Check,
  ChevronRight,
  ArrowLeft,
  X,
  Package,
  Wrench,
  Receipt,
  LogOut,
  Skull,
  Stethoscope,
  GitMerge,
  Layers,
  Baby,
  Scale,
  ShoppingBag,
  Sparkles,
  CheckSquare,
  Calendar,
  AlertCircle,
  AlertTriangle,
  Plus,
  TrendingUp,
} from 'lucide-react';
import { RecordKiddingModal } from '../components/RecordKiddingModal';
import {
  getActiveConfirmedPregnancies,
  getGroupBadgeStyle,
  parseGoatGroup,
  getPermittedMatingGroups,
  isBreedingEligible,
} from '../utils/breedingHelper';
import { formatGoatAge } from '../utils/dateHelper';
import { BreedingEstimatorView } from './BreedingEstimatorView';

export const StaffFrontlineView: React.FC = () => {
  const {
    farmName,
    activeStaffUser,
    activeRole,
    setActiveRole,
    logout,
    goats,
    addGoat,
    updateGoat,
    farmTasks,
    toggleTaskDone,
    addFarmTask,
    doeFlushingRecords,
    addDoeFlushingRecord,
    buckConditioningRecords,
    addBuckConditioningRecord,
    breeding,
    addBreeding,
    kidGrowthRecords,
    updateKidGrowthRecord,
    feeds,
    updateFeed,
    fodder,
    harvestFodder,
    farmInputs,
    updateFarmInput,
    medications,
    updateMedication,
    machinery,
    updateMachinery,
    expenses,
    addExpense,
    sales,
    stockMovements,
    addStockMovement,
    health,
    addHealth,
    mortalities,
    addMortality,
    addSale,
    logActivity,
    activities,
  } = useFarm();

  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { currency, formatCurrency } = useUnits();

  // Main Tabs: Tasks, Goats, Record, Alerts
  type StaffTab = 'tasks' | 'goats' | 'record' | 'alerts';
  const [activeTab, setActiveTab] = useState<StaffTab>('tasks');

  // Record Sub-Action: when null, shows the list of 10 actions. When set, renders the dedicated form page!
  type RecordSubAction =
    | 'sick'
    | 'death'
    | 'pre_breeding'
    | 'mating'
    | 'birth'
    | 'weigh'
    | 'stock'
    | 'machinery'
    | 'expense'
    | 'sales';

  const [activeRecordAction, setActiveRecordAction] = useState<RecordSubAction | null>(null);

  // Sub-page in "Goats": selected goat profile
  const [selectedGoatProfile, setSelectedGoatProfile] = useState<GoatRecord | null>(null);
  const [goatSearchQuery, setGoatSearchQuery] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('ALL');

  const staffName = activeStaffUser?.full_name || 'Staff';
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // -------------------------------------------------------------
  // 1. TASKS: Standard Daily Tasks & Recent Operations Feed
  // -------------------------------------------------------------
  const [taskTab, setTaskTab] = useState<'pending' | 'recent'>('pending');
  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskCategory, setNewTaskCategory] = useState<'feeding' | 'routine' | 'hoof' | 'farm_record'>('feeding');
  const [newTaskUrgency, setNewTaskUrgency] = useState<'normal' | 'urgent'>('normal');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState(todayStr);

  // Exclude clinical/medical tasks (belong strictly to Vet)
  const isMedicalTask = (t: FarmTaskItem): boolean => {
    const cat = (t.category || '').toLowerCase();
    const title = (t.title || '').toLowerCase();
    const desc = (t.description || '').toLowerCase();
    if (
      cat === 'vaccination' ||
      cat === 'medical' ||
      cat === 'deworming' ||
      cat === 'health' ||
      cat === 'clinical' ||
      cat === 'treatment' ||
      cat === 'vet'
    ) {
      return true;
    }
    if (
      title.includes('vaccin') ||
      title.includes('deworm') ||
      title.includes('injection') ||
      title.includes('antibiotic') ||
      title.includes('clinical') ||
      title.includes('autopsy') ||
      desc.includes('vaccin') ||
      desc.includes('injection')
    ) {
      return true;
    }
    return false;
  };

  const staffDailyTasks = useMemo(() => {
    return farmTasks.filter(t => !isMedicalTask(t));
  }, [farmTasks]);

  const pendingTasks = useMemo(() => {
    return staffDailyTasks.filter(t => !t.is_completed);
  }, [staffDailyTasks]);

  // Strictly personal activities performed by this staff member (max 20, privacy-preserved & deduplicated)
  const myRecentActivities = useMemo(() => {
    const currentId = activeStaffUser?.id;
    const currentName = (activeStaffUser?.full_name || staffName || '').toLowerCase().trim();
    const currentUsername = (activeStaffUser?.username || '').toLowerCase().trim();

    const userActivities = (activities || []).filter(act => {
      // 1. Direct ID match
      if (currentId && act.user_id && act.user_id === currentId) {
        return true;
      }
      // 2. Exact user_name match
      const actUserName = (act.user_name || '').toLowerCase().trim();
      if (currentName && actUserName === currentName) {
        return true;
      }
      if (currentUsername && actUserName === currentUsername) {
        return true;
      }
      // 3. Action string starts with or mentions staff name
      if (currentName && act.action) {
        const actLower = act.action.toLowerCase();
        if (actLower.startsWith(currentName) || actLower.includes(`${currentName} `)) {
          return true;
        }
      }
      // 4. Fallback for username match in act.action
      if (currentUsername && act.action) {
        const actLower = act.action.toLowerCase();
        if (actLower.startsWith(currentUsername) || actLower.includes(`${currentUsername} `)) {
          return true;
        }
      }
      return false;
    });

    // Most recent first
    const sorted = [...userActivities].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    // Deduplicate same-time or companion double-logged actions (e.g. stock movement + stock usage)
    const deduped: typeof userActivities = [];
    for (const item of sorted) {
      const itemActionNorm = item.action ? item.action.toLowerCase() : '';
      const itemTime = new Date(item.timestamp).getTime();

      const isDuplicate = deduped.some(existing => {
        const existingTime = new Date(existing.timestamp).getTime();
        // If logged within 10 seconds of each other
        if (Math.abs(itemTime - existingTime) > 10000) return false;

        const existingActionNorm = existing.action ? existing.action.toLowerCase() : '';

        // Exact match
        if (itemActionNorm === existingActionNorm) return true;

        // Stock duplicate pair (e.g. "issued stock: ..." & "recorded stock movement: ...")
        if (itemActionNorm.includes('stock') && existingActionNorm.includes('stock')) return true;

        // Breeding duplicate pair
        if (itemActionNorm.includes('mating') && existingActionNorm.includes('mating')) return true;

        // Mortality duplicate pair
        if (
          (itemActionNorm.includes('mortality') || itemActionNorm.includes('death')) &&
          (existingActionNorm.includes('mortality') || existingActionNorm.includes('death'))
        ) {
          return true;
        }

        // Expense duplicate pair
        if (itemActionNorm.includes('expense') && existingActionNorm.includes('expense')) return true;

        // Sale duplicate pair
        if (itemActionNorm.includes('sale') && existingActionNorm.includes('sale')) return true;

        return false;
      });

      if (!isDuplicate) {
        deduped.push(item);
      }
    }

    return deduped.slice(0, 20);
  }, [activities, activeStaffUser, staffName]);

  const formatActionDisplay = (actionText: string) => {
    if (!actionText) return '';
    let formatted = actionText.trim();

    // Strip staff name/username if prepended at the start (e.g. "blasio issued stock: ..." -> "Issued stock: ...")
    const knownNames = [
      activeStaffUser?.full_name,
      activeStaffUser?.username,
      staffName,
      'blasio',
      'lula',
    ].filter(Boolean) as string[];

    for (const name of knownNames) {
      const trimmed = name.trim();
      if (!trimmed) continue;
      const regex = new RegExp(`^${trimmed}\\s+`, 'i');
      if (regex.test(formatted)) {
        formatted = formatted.replace(regex, '');
        // Capitalize first letter
        formatted = formatted.charAt(0).toUpperCase() + formatted.slice(1);
        break;
      }
    }

    // Clean up common prefixes to match active record statement style
    if (/^logged mating:\s*/i.test(formatted)) {
      formatted = formatted.replace(/^logged mating:\s*/i, 'Recorded mating event: ');
    } else if (/^logged kidding:\s*/i.test(formatted)) {
      formatted = formatted.replace(/^logged kidding:\s*/i, 'Recorded birth / kidding delivery: ');
    } else if (/^reported sick goat:?\s*/i.test(formatted)) {
      formatted = formatted.replace(/^reported sick goat:?\s*/i, 'Reported sick goat: ');
    } else if (/^reported death of:?\s*/i.test(formatted)) {
      formatted = formatted.replace(/^reported death of:?\s*/i, 'Reported death of: ');
    } else if (/^reported mortality:?\s*/i.test(formatted)) {
      formatted = formatted.replace(/^reported mortality:?\s*/i, 'Recorded mortality: ');
    } else if (/^weighed kid:?\s*/i.test(formatted)) {
      formatted = formatted.replace(/^weighed kid:?\s*/i, 'Weighed kid: ');
    } else if (/^issued stock:\s*/i.test(formatted)) {
      formatted = formatted.replace(/^issued stock:\s*/i, 'Issued stock: ');
    } else if (/^started Doe Flushing protocol for\s*/i.test(formatted)) {
      formatted = formatted.replace(/^started Doe Flushing protocol for\s*/i, 'Started Doe Flushing for ');
    } else if (/^recorded Buck Prep for\s*/i.test(formatted)) {
      formatted = formatted.replace(/^recorded Buck Prep for\s*/i, 'Recorded Buck Prep for ');
    }

    return formatted;
  };

  const handleToggleTask = async (task: FarmTaskItem) => {
    await runWithLoading(
      async () => {
        await toggleTaskDone(task.id, !task.is_completed, task.title);
        showToast(task.is_completed ? 'Task reopened' : 'Task completed', 'success');
      },
      task.is_completed ? 'Reopening Task...' : 'Completing Task...',
      task.title
    );
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;

    await runWithLoading(
      async () => {
        await addFarmTask({
          title: newTaskTitle.trim(),
          category: newTaskCategory,
          due_date: newTaskDueDate || todayStr,
          urgency: newTaskUrgency,
          description: newTaskDesc.trim() || undefined,
          is_completed: false,
          created_by: staffName,
        });
        showToast('Task added successfully', 'success');
        setNewTaskTitle('');
        setNewTaskDesc('');
        setShowAddTaskModal(false);
      },
      'Adding Task...',
      'Scheduling daily farm task'
    );
  };

  // -------------------------------------------------------------
  // 2. GOATS: Search and Details
  // -------------------------------------------------------------
  const filteredGoats = useMemo(() => {
    return goats.filter(g => {
      if (g.status === 'Dead' || g.status === 'Deceased' || g.status === 'Sold') return false;
      const cleanQ = goatSearchQuery.trim().toLowerCase();
      const matchSearch =
        !cleanQ ||
        g.tag_number.toLowerCase().includes(cleanQ) ||
        (g.name && g.name.toLowerCase().includes(cleanQ)) ||
        (g.breed && g.breed.toLowerCase().includes(cleanQ));
      const matchGroup = selectedGroupFilter === 'ALL' || (g.group || '').toUpperCase() === selectedGroupFilter;
      return matchSearch && matchGroup;
    });
  }, [goats, goatSearchQuery, selectedGroupFilter]);

  const activeHerdGoats = useMemo(() => {
    return goats.filter(g => g.status !== 'Sold' && g.status !== 'Dead' && g.status !== 'Deceased');
  }, [goats]);

  const doesHerd = useMemo(() => {
    return goats.filter(g => g.gender === 'Female' && g.status !== 'Sold');
  }, [goats]);

  const bucksHerd = useMemo(() => {
    return goats.filter(g => g.gender === 'Male' && g.status !== 'Sold');
  }, [goats]);

  // -------------------------------------------------------------
  // 3. RECORD ACTIONS STATE & HANDLERS
  // -------------------------------------------------------------

  // 1. Report Sick
  const [sickTag, setSickTag] = useState('');
  const [sickCheckupDate, setSickCheckupDate] = useState(todayStr);
  const [sickCheckupType, setSickCheckupType] = useState<'Illness' | 'Routine' | 'Deworming' | 'Observation' | 'Pregnancy Check'>('Illness');
  const [sickStatus, setSickStatus] = useState<'Observation' | 'Under Treatment' | 'Critical' | 'Quarantine' | 'Deceased' | 'Active'>('Observation');
  const [sickSymptoms, setSickSymptoms] = useState<string[]>([]);
  const [sickCustomSymptoms, setSickCustomSymptoms] = useState('');
  const [sickDiagnosis, setSickDiagnosis] = useState('');
  const [sickTreatment, setSickTreatment] = useState('');

  const handleSubmitSickReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sickTag.trim()) {
      showToast('Select a goat tag', 'error');
      return;
    }
    const goat = goats.find(g => g.tag_number.toLowerCase() === sickTag.trim().toLowerCase());
    if (!goat) {
      showToast(`Goat #${sickTag} not found`, 'error');
      return;
    }

    await runWithLoading(
      async () => {
        const conditionStr = sickDiagnosis.trim() || sickCheckupType;
        const symptomsList = [...sickSymptoms, sickCustomSymptoms].filter(Boolean).join(', ');
        const healthRecordStatus: 'Healthy' | 'Under Treatment' | 'Critical' | 'Recovered' | 'Observation' | 'Deceased' =
          sickStatus === 'Active' ? 'Healthy' : sickStatus === 'Quarantine' ? 'Observation' : sickStatus;

        await addHealth({
          goat_id: goat.id,
          condition: conditionStr,
          treatment: sickTreatment.trim() || 'Observed and isolated by staff',
          checkup_date: sickCheckupDate,
          checkup_type: sickCheckupType,
          status: healthRecordStatus,
          notes: symptomsList ? `Symptoms: ${symptomsList}` : undefined,
          vet_name: staffName,
        });

        await updateGoat(goat.id, {
          status: sickStatus as any,
        });

        await logActivity(
          `Logged health checkup for #${goat.tag_number} - Status updated to ${sickStatus}`,
          'Health',
          conditionStr
        );

        showToast(`Health checkup saved. #${goat.tag_number} status set to ${sickStatus}`, 'success');
        setSickTag('');
        setSickDiagnosis('');
        setSickTreatment('');
        setSickSymptoms([]);
        setSickCustomSymptoms('');
        setActiveRecordAction(null);
      },
      'Saving Health Checkup...',
      `Updating animal #${goat.tag_number} status`
    );
  };

  // 2. Report Death (Mortality) - Connected directly to Mortality Module functionality
  const [deathTag, setDeathTag] = useState('');
  const [deathDate, setDeathDate] = useState(todayStr);
  const [deathCause, setDeathCause] = useState('Pneumonia');
  const [deathCustomCause, setDeathCustomCause] = useState('');
  const [deathAge, setDeathAge] = useState('');
  const [deathWeight, setDeathWeight] = useState<number | ''>('');
  const [deathError, setDeathError] = useState<string | null>(null);

  const selectedMortalityGoat = useMemo(() => {
    if (!deathTag.trim()) return null;
    const cleanTag = deathTag.trim().toUpperCase();
    return goats.find(
      g =>
        g.tag_number.toUpperCase() === cleanTag ||
        (g.name && g.name.trim().toUpperCase() === cleanTag) ||
        g.id === deathTag.trim()
    );
  }, [goats, deathTag]);

  const handleSelectMortalityGoat = (val: string) => {
    setDeathTag(val);
    setDeathError(null);
    const matched = goats.find(
      g =>
        g.tag_number.toUpperCase() === val.toUpperCase() ||
        (g.name && g.name.trim().toUpperCase() === val.toUpperCase()) ||
        g.id === val
    );
    if (matched) {
      if (matched.weight_kg) setDeathWeight(matched.weight_kg);
      if (matched.dob) {
        try {
          const diffMs = Date.now() - new Date(matched.dob).getTime();
          const months = Math.round(diffMs / (1000 * 60 * 60 * 24 * 30.4375));
          if (months >= 24) {
            setDeathAge(`${(months / 12).toFixed(1)} yrs`);
          } else {
            setDeathAge(`${months} months`);
          }
        } catch {
          // ignore
        }
      }
    }
  };

  const handleSubmitDeathReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deathTag.trim()) {
      setDeathError('Please select or enter a goat tag.');
      return;
    }
    const cleanTag = deathTag.trim().toUpperCase();
    const matchedGoat = goats.find(
      g =>
        g.tag_number.toUpperCase() === cleanTag ||
        (g.name && g.name.trim().toUpperCase() === cleanTag) ||
        g.id === deathTag.trim()
    );
    if (!matchedGoat) {
      setDeathError(`Cannot find goat "${deathTag}" in herd list.`);
      return;
    }

    if (matchedGoat.status === 'Dead' || matchedGoat.status === 'Deceased') {
      setDeathError(`Goat #${matchedGoat.tag_number} is already recorded as deceased.`);
      return;
    }

    const finalCause =
      deathCause === 'Other' && deathCustomCause.trim()
        ? deathCustomCause.trim()
        : deathCause;

    await runWithLoading(
      async () => {
        await addMortality({
          goat_id: matchedGoat.tag_number,
          goat_name: matchedGoat.name,
          breed: matchedGoat.breed,
          gender: matchedGoat.gender,
          death_date: deathDate || todayStr,
          death_cause: finalCause,
          custom_cause: deathCause === 'Other' ? deathCustomCause.trim() : undefined,
          death_age: deathAge ? String(deathAge) : undefined,
          death_weight_kg: deathWeight ? Number(deathWeight) : undefined,
        });

        // Flag goat with awaiting vet confirmation so it appears in the vet frontline Tasks and Goats
        await updateGoat(matchedGoat.id, {
          status: 'Awaiting Vet',
          awaiting_vet_confirmation: true,
          death_reported_by: staffName,
          death_reported_at: new Date().toISOString(),
          death_sighting_notes: `Mortality reported by staff ${staffName}. Suspected: ${finalCause}`,
        });

        await logActivity(
          `Reported mortality of #${matchedGoat.tag_number}: ${finalCause}`,
          'Mortality',
          `Reported by ${staffName} • Awaiting Vet Autopsy / Certification`
        );

        showToast(
          `Mortality record logged for Goat #${matchedGoat.tag_number}. Herd statistics synchronized.`,
          'success'
        );
        setDeathTag('');
        setDeathCustomCause('');
        setDeathAge('');
        setDeathWeight('');
        setDeathError(null);
        setActiveRecordAction(null);
      },
      `Logging mortality record for #${matchedGoat.tag_number}...`,
      'Updating herd vital records and mortality rate'
    );
  };

  // 3. Pre-Breeding
  const [preBreedingTab, setPreBreedingTab] = useState<'flushing' | 'buck_prep'>('flushing');
  const [flushDoeTag, setFlushDoeTag] = useState('');
  const [flushStartDate, setFlushStartDate] = useState(todayStr);
  const [flushDiet, setFlushDiet] = useState('High-protein alfalfa + 300g concentrate per head/day');
  const [flushTargetBCS, setFlushTargetBCS] = useState<number>(3.5);
  const [flushMinerals, setFlushMinerals] = useState('Chelated mineral lick block');
  const [flushNotes, setFlushNotes] = useState('');

  const [buckTag, setBuckTag] = useState('');
  const [buckInspectionDate, setBuckInspectionDate] = useState(todayStr);
  const [buckSoundness, setBuckSoundness] = useState('Sound / Healthy');
  const [buckFeeding, setBuckFeeding] = useState('High-protein ration');
  const [buckNotes, setBuckNotes] = useState('');

  const handleSubmitFlushing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flushDoeTag.trim()) {
      showToast('Select doe tag', 'error');
      return;
    }
    const doe = doesHerd.find(g => g.tag_number.toLowerCase() === flushDoeTag.trim().toLowerCase());
    if (!doe) {
      showToast(`Doe #${flushDoeTag} not found`, 'error');
      return;
    }

    await runWithLoading(
      async () => {
        await addDoeFlushingRecord({
          doe_tag: doe.tag_number,
          start_date: flushStartDate,
          end_date: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          feeding_program: flushDiet,
          body_condition: flushTargetBCS >= 3.5 ? 'Good' : 'Moderate',
          status: 'Ongoing',
          notes: `Target BCS: ${flushTargetBCS}. Minerals: ${flushMinerals}. ${flushNotes}`.trim(),
        });

        showToast(`Doe flushing protocol saved for #${doe.tag_number}`, 'success');
        setFlushDoeTag('');
        setFlushNotes('');
        setActiveRecordAction(null);
      },
      'Saving Doe Flushing...',
      `Logging protocol for #${doe.tag_number}`
    );
  };

  const handleSubmitBuckPrep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buckTag.trim()) {
      showToast('Select buck tag', 'error');
      return;
    }
    const buck = bucksHerd.find(g => g.tag_number.toLowerCase() === buckTag.trim().toLowerCase());
    if (!buck) {
      showToast(`Buck #${buckTag} not found`, 'error');
      return;
    }

    await runWithLoading(
      async () => {
        await addBuckConditioningRecord({
          buck_tag: buck.tag_number,
          start_date: buckInspectionDate,
          end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          body_condition: 'Good',
          health_status: 'Healthy',
          breeding_readiness: 'Ready',
          notes: `Soundness: ${buckSoundness}. Diet: ${buckFeeding}. ${buckNotes}`.trim(),
        });

        showToast(`Buck preparation protocol saved for #${buck.tag_number}`, 'success');
        setBuckTag('');
        setBuckNotes('');
        setActiveRecordAction(null);
      },
      'Saving Buck Prep...',
      `Logging protocol for #${buck.tag_number}`
    );
  };

  // 4. Log Mating
  const [mateDoeTag, setMateDoeTag] = useState('');
  const [mateBuckTag, setMateBuckTag] = useState('');
  const [mateDate, setMateDate] = useState(todayStr);
  const [mateType, setMateType] = useState<string>('Natural Pen Mating');
  const [mateNotes, setMateNotes] = useState('');

  // Flushing does tags & conditioned bucks tags
  const flushingDoeTags = useMemo(() => {
    return new Set(
      doeFlushingRecords
        .filter(r => r.status === 'Ongoing')
        .map(r => r.doe_tag.trim().toUpperCase())
    );
  }, [doeFlushingRecords]);

  const conditionedBuckTags = useMemo(() => {
    return new Set(
      buckConditioningRecords
        .filter(r => r.breeding_readiness === 'Ready' || r.health_status === 'Healthy')
        .map(r => r.buck_tag.trim().toUpperCase())
    );
  }, [buckConditioningRecords]);

  // Eligible does for mating (Age >= 12m, weight >= 25kg, alive, female, or enrolled in flushing)
  const matingEligibleDoes = useMemo(() => {
    return goats
      .filter(g => {
        if (g.status === 'Dead' || g.status === 'Deceased' || g.status === 'Sold') return false;
        if (g.gender !== 'Female') return false;
        const inFlushing = flushingDoeTags.has(g.tag_number.trim().toUpperCase());
        return inFlushing || isBreedingEligible(g, 'Female');
      })
      .sort((a, b) => {
        const aFlush = flushingDoeTags.has(a.tag_number.trim().toUpperCase()) ? 1 : 0;
        const bFlush = flushingDoeTags.has(b.tag_number.trim().toUpperCase()) ? 1 : 0;
        return bFlush - aFlush;
      });
  }, [goats, flushingDoeTags]);

  // Eligible bucks for mating (Age >= 12m, weight >= 35kg, alive, male, or enrolled in conditioning)
  const matingEligibleBucks = useMemo(() => {
    return goats
      .filter(g => {
        if (g.status === 'Dead' || g.status === 'Deceased' || g.status === 'Sold') return false;
        if (g.gender !== 'Male') return false;
        const inConditioning = conditionedBuckTags.has(g.tag_number.trim().toUpperCase());
        return inConditioning || isBreedingEligible(g, 'Male');
      })
      .sort((a, b) => {
        const aCond = conditionedBuckTags.has(a.tag_number.trim().toUpperCase()) ? 1 : 0;
        const bCond = conditionedBuckTags.has(b.tag_number.trim().toUpperCase()) ? 1 : 0;
        return bCond - aCond;
      });
  }, [goats, conditionedBuckTags]);

  const selectedMateDoe = useMemo(() => {
    if (!mateDoeTag) return null;
    return goats.find(g => g.tag_number.trim().toUpperCase() === mateDoeTag.trim().toUpperCase()) || null;
  }, [goats, mateDoeTag]);

  const selectedMateBuck = useMemo(() => {
    if (!mateBuckTag) return null;
    return goats.find(g => g.tag_number.trim().toUpperCase() === mateBuckTag.trim().toUpperCase()) || null;
  }, [goats, mateBuckTag]);

  const selectedMateDoeGroup = parseGoatGroup(selectedMateDoe?.group);
  const selectedMateBuckGroup = parseGoatGroup(selectedMateBuck?.group);

  const hasMatingInbreedingConflict = Boolean(
    selectedMateDoeGroup && selectedMateBuckGroup && selectedMateDoeGroup === selectedMateBuckGroup
  );

  const eligibleBucksForSelectedDoe = useMemo(() => {
    return matingEligibleBucks;
  }, [matingEligibleBucks]);

  const eligibleDoesForSelectedBuck = useMemo(() => {
    return matingEligibleDoes;
  }, [matingEligibleDoes]);

  const projectedDueDate = useMemo(() => {
    try {
      const d = new Date(mateDate);
      d.setDate(d.getDate() + 150);
      return d.toISOString().split('T')[0];
    } catch {
      return '';
    }
  }, [mateDate]);

  const handleSubmitMating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mateDoeTag.trim() || !mateBuckTag.trim()) {
      showToast('Select Doe and Buck tags', 'error');
      return;
    }
    const doe = goats.find(g => g.tag_number.toLowerCase() === mateDoeTag.trim().toLowerCase());
    const buck = goats.find(g => g.tag_number.toLowerCase() === mateBuckTag.trim().toLowerCase());
    if (!doe || !buck) {
      showToast('Doe or Buck not found', 'error');
      return;
    }

    if (hasMatingInbreedingConflict && selectedMateDoeGroup) {
      showToast(
        `Inbreeding rule: Group ${selectedMateDoeGroup} cannot mate with Group ${selectedMateBuckGroup}. Permitted groups: ${getPermittedMatingGroups(selectedMateDoeGroup).join(', ')}`,
        'error'
      );
      return;
    }

    await runWithLoading(
      async () => {
        await addBreeding({
          female_id: doe.tag_number,
          male_id: buck.tag_number,
          mating_date: mateDate,
          expected_birth: projectedDueDate,
          status: 'Active',
          notes: `Mating type: ${mateType}. Handled by ${staffName}. Doe Group: ${selectedMateDoeGroup || '—'}, Buck Group: ${selectedMateBuckGroup || '—'}. ${mateNotes}`.trim(),
        });

        await updateGoat(doe.id, {
          status: 'Pregnant',
        });

        showToast(`Mating recorded for Doe #${doe.tag_number}. Expected: ${projectedDueDate}`, 'success');
        setMateDoeTag('');
        setMateBuckTag('');
        setMateNotes('');
        setActiveRecordAction(null);
      },
      'Saving Mating Record...',
      `Expected Kidding: ${projectedDueDate}`
    );
  };

  // 5. Record Birth
  const [birthDamTag, setBirthDamTag] = useState('');
  const [birthSireTag, setBirthSireTag] = useState('');
  const [birthDate, setBirthDate] = useState(todayStr);
  const [deliveryType, setDeliveryType] = useState('Normal / Unassisted');
  const [bornAliveCount, setBornAliveCount] = useState<number>(1);
  const [stillbornCount, setStillbornCount] = useState<number>(0);
  const [kid1Tag, setKid1Tag] = useState('');
  const [kid1Gender, setKid1Gender] = useState<'Female' | 'Male'>('Female');
  const [kid1Weight, setKid1Weight] = useState<number>(3.2);

  const handleSubmitBirth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!birthDamTag.trim()) {
      showToast('Select dam tag', 'error');
      return;
    }
    const dam = doesHerd.find(g => g.tag_number.toLowerCase() === birthDamTag.trim().toLowerCase());
    if (!dam) {
      showToast(`Dam #${birthDamTag} not found`, 'error');
      return;
    }

    await runWithLoading(
      async () => {
        await addBreeding({
          female_id: dam.tag_number,
          male_id: birthSireTag.trim() || 'Unknown',
          mating_date: new Date(Date.now() - 150 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          expected_birth: birthDate,
          actual_birth_date: birthDate,
          delivered_date: birthDate,
          status: 'Delivered',
          kids_born: bornAliveCount,
          notes: `Delivery: ${deliveryType}. Alive: ${bornAliveCount}, Stillborn: ${stillbornCount}. Recorded by ${staffName}.`,
        });

        if (kid1Tag.trim()) {
          await addGoat({
            tag_number: kid1Tag.trim(),
            name: `Kid of #${dam.tag_number}`,
            gender: kid1Gender,
            breed: dam.breed || 'Boer Cross',
            dob: birthDate,
            dam_tag: dam.tag_number,
            sire_tag: birthSireTag.trim() || undefined,
            status: 'Active',
            weight_kg: kid1Weight,
            group: dam.group || 'A',
          });
        }

        await updateGoat(dam.id, {
          status: 'Active',
        });

        await logActivity(
          `Recorded birth for Dam #${dam.tag_number} (${bornAliveCount} alive)`,
          'Breeding',
          `Delivery: ${deliveryType}`
        );

        showToast(`Birth recorded for Dam #${dam.tag_number}`, 'success');
        setBirthDamTag('');
        setBirthSireTag('');
        setKid1Tag('');
        setActiveRecordAction(null);
      },
      'Recording Birth & Kidding...',
      `Registering newborn kids into registry`
    );
  };

  // Pregnancy & Kidding Monitor states
  const [selectedBreedingForDelivery, setSelectedBreedingForDelivery] = useState<BreedingRecord | null>(null);
  const [pregnancyTabFilter, setPregnancyTabFilter] = useState<'pregnant' | 'delivered' | 'direct'>('pregnant');
  const [pregnancySearchQuery, setPregnancySearchQuery] = useState('');

  const activeConfirmedDoes = useMemo(() => {
    const list = getActiveConfirmedPregnancies(breeding, goats, kidGrowthRecords);
    const existingTags = new Set(list.map(b => b.female_id.trim().toUpperCase()));
    goats.forEach(g => {
      const t = g.tag_number.trim().toUpperCase();
      if (g.status === 'Pregnant' && !existingTags.has(t)) {
        list.push({
          id: 'preg-' + g.id,
          female_id: g.tag_number,
          male_id: g.sire_tag || 'Herd Sire',
          mating_date: g.created_at?.split('T')[0] || todayStr,
          expected_birth: todayStr,
          status: 'Active',
          breed: g.breed,
          conception_status: 'Confirmed',
          dam_group: g.group ? parseGoatGroup(g.group) || undefined : undefined,
        });
        existingTags.add(t);
      }
    });
    return list;
  }, [breeding, goats, kidGrowthRecords, todayStr]);

  const deliveredConfirmedRecords = useMemo(() => {
    return breeding.filter(b => b.status === 'Delivered');
  }, [breeding]);

  const displayedPregnantRecords = useMemo(() => {
    if (!pregnancySearchQuery.trim()) return activeConfirmedDoes;
    const q = pregnancySearchQuery.trim().toLowerCase();
    return activeConfirmedDoes.filter(
      b =>
        b.female_id.toLowerCase().includes(q) ||
        b.male_id.toLowerCase().includes(q) ||
        (b.breed && b.breed.toLowerCase().includes(q))
    );
  }, [activeConfirmedDoes, pregnancySearchQuery]);

  // 6. Weigh Kids
  const [kidRegistrySearch, setKidRegistrySearch] = useState('');
  const [kidGenderFilter, setKidGenderFilter] = useState<'All' | 'Female' | 'Male'>('All');
  const [editingKidWeightId, setEditingKidWeightId] = useState<string | null>(null);
  const [newKidWeightVal, setNewKidWeightVal] = useState<number>(0);

  const nurseryKids = useMemo(() => {
    return kidGrowthRecords.filter(k => {
      const matchSearch =
        !kidRegistrySearch ||
        k.kid_tag.toLowerCase().includes(kidRegistrySearch.toLowerCase()) ||
        (k.dam_tag && k.dam_tag.toLowerCase().includes(kidRegistrySearch.toLowerCase()));
      const matchGender = kidGenderFilter === 'All' || k.gender === kidGenderFilter;
      return matchSearch && matchGender;
    });
  }, [kidGrowthRecords, kidRegistrySearch, kidGenderFilter]);

  const handleSaveKidWeight = async (kid: KidGrowthRecord, weight: number) => {
    await runWithLoading(
      async () => {
        await updateKidGrowthRecord(kid.id, {
          thirty_day_weight_kg: weight,
        });

        const matchingGoat = goats.find(g => g.tag_number.toLowerCase() === kid.kid_tag.toLowerCase());
        if (matchingGoat) {
          await updateGoat(matchingGoat.id, {
            weight_kg: weight,
          });
        }

        await logActivity(
          `Weighed kid #${kid.kid_tag}: updated to ${weight} kg`,
          'Task',
          `New weight: ${weight} kg`
        );

        showToast(`Weight updated to ${weight} kg for #${kid.kid_tag}`, 'success');
        setEditingKidWeightId(null);
      },
      'Updating Kid Weight...',
      `Recording ${weight} kg for #${kid.kid_tag}`
    );
  };

  // 7. Use Stock
  const [stockCategory, setStockCategory] = useState<'feed' | 'input' | 'medication' | 'fodder'>('feed');
  const [stockItemId, setStockItemId] = useState('');
  const [stockQuantity, setStockQuantity] = useState<number>(1);
  const [stockPurpose, setStockPurpose] = useState('');

  const selectedStockItemInfo = useMemo(() => {
    if (!stockItemId) return null;
    if (stockCategory === 'feed') {
      const f = feeds.find(i => i.id === stockItemId);
      return f ? { name: f.name, unit: f.unit, available: f.quantity } : null;
    }
    if (stockCategory === 'input') {
      const i = farmInputs.find(item => item.id === stockItemId);
      return i ? { name: i.name, unit: i.unit, available: i.quantity } : null;
    }
    if (stockCategory === 'medication') {
      const m = medications.find(item => item.id === stockItemId);
      return m ? { name: m.name, unit: m.unit || 'units', available: m.quantity ?? 0 } : null;
    }
    if (stockCategory === 'fodder') {
      const fd = fodder.find(item => item.id === stockItemId);
      return fd ? { name: fd.name, unit: fd.unit || 'kg', available: fd.quantity || 0 } : null;
    }
    return null;
  }, [stockCategory, stockItemId, feeds, farmInputs, medications, fodder]);

  const handleSubmitStockUsage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockItemId || stockQuantity <= 0) {
      showToast('Specify an item and valid quantity', 'error');
      return;
    }

    await runWithLoading(
      async () => {
        if (stockCategory === 'feed') {
          const item = feeds.find(f => f.id === stockItemId);
          if (!item) return;
          const newQty = Math.max(0, item.quantity - stockQuantity);
          await updateFeed(item.id, { quantity: newQty });
          await addStockMovement({
            item_id: item.id,
            item_name: item.name,
            inventory_category: 'Feeds & Supplements',
            movement_type: 'Issue',
            quantity: stockQuantity,
            unit: item.unit,
            date: todayStr,
            handled_by: staffName,
            notes: stockPurpose || 'Daily feeding allocation',
          });
        } else if (stockCategory === 'input') {
          const item = farmInputs.find(i => i.id === stockItemId);
          if (!item) return;
          const newQty = Math.max(0, item.quantity - stockQuantity);
          await updateFarmInput(item.id, { quantity: newQty });
          await addStockMovement({
            item_id: item.id,
            item_name: item.name,
            inventory_category: 'Farm Inputs',
            movement_type: 'Issue',
            quantity: stockQuantity,
            unit: item.unit,
            date: todayStr,
            handled_by: staffName,
            notes: stockPurpose || 'Farm maintenance / input usage',
          });
        } else if (stockCategory === 'medication') {
          const item = medications.find(m => m.id === stockItemId);
          if (!item) return;
          const newQty = Math.max(0, (item.quantity ?? 0) - stockQuantity);
          await updateMedication(item.id, { quantity: newQty });
          await addStockMovement({
            item_id: item.id,
            item_name: item.name,
            inventory_category: 'Medications',
            movement_type: 'Issue',
            quantity: stockQuantity,
            unit: item.unit || 'units',
            date: todayStr,
            handled_by: staffName,
            notes: stockPurpose || 'Consumables allocation',
          });
        } else if (stockCategory === 'fodder') {
          const item = fodder.find(f => f.id === stockItemId);
          if (!item) return;
          await harvestFodder(item.id, -stockQuantity);
          await addStockMovement({
            item_id: item.id,
            item_name: item.name,
            inventory_category: 'Fodder',
            movement_type: 'Issue',
            quantity: stockQuantity,
            unit: item.unit || 'kg',
            date: todayStr,
            handled_by: staffName,
            notes: stockPurpose || 'Fodder feeding allocation',
          });
        }

        showToast(`Stock deducted: ${stockQuantity} ${selectedStockItemInfo?.unit || ''}`, 'success');
        setStockItemId('');
        setStockPurpose('');
        setActiveRecordAction(null);
      },
      'Deducting Stock...',
      `Updating inventory records`
    );
  };

  // 8. Machinery
  const [machineId, setMachineId] = useState('');
  const [machineActionType, setMachineActionType] = useState<'Fault' | 'Service' | 'Usage'>('Fault');
  const [machineHours, setMachineHours] = useState<number>(0);
  const [machineFuelLiters, setMachineFuelLiters] = useState<number>(0);
  const [machineDesc, setMachineDesc] = useState('');

  const handleSubmitMachineReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!machineId) {
      showToast('Select equipment', 'error');
      return;
    }
    const item = machinery.find(m => m.id === machineId);
    if (!item) return;

    await runWithLoading(
      async () => {
        if (machineActionType === 'Fault') {
          await updateMachinery(item.id, {
            status: 'Needs Maintenance',
          });
          await addFarmTask({
            title: `Repair: ${item.name}`,
            category: 'routine',
            due_date: todayStr,
            urgency: 'high',
            description: `Reported by ${staffName}: ${machineDesc}`,
            is_completed: false,
            created_by: staffName,
          });
        } else if (machineActionType === 'Service') {
          await updateMachinery(item.id, {
            status: 'Operational',
            last_service_date: todayStr,
          });
        }

        await logActivity(
          `Logged machinery ${machineActionType}: ${item.name}`,
          'Task',
          `Hours: ${machineHours}, Fuel: ${machineFuelLiters}L. ${machineDesc}`
        );

        showToast(`Machinery log recorded for ${item.name}`, 'success');
        setMachineId('');
        setMachineDesc('');
        setMachineHours(0);
        setMachineFuelLiters(0);
        setActiveRecordAction(null);
      },
      'Saving Machinery Log...',
      `Updating equipment ${item.name}`
    );
  };

  // 9. Log Expense
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('Feed');
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState<number>(0);
  const [expDate, setExpDate] = useState(todayStr);
  const [expPaymentMethod, setExpPaymentMethod] = useState<'Cash' | 'M-Pesa' | 'Bank Transfer'>('Cash');
  const [expVendor, setExpVendor] = useState('');
  const [expNotes, setExpNotes] = useState('');

  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim() || expAmount <= 0) {
      showToast('Provide title and valid amount', 'error');
      return;
    }

    await runWithLoading(
      async () => {
        await addExpense({
          category: expCategory,
          title: expTitle.trim(),
          amount: Number(expAmount),
          date: expDate || todayStr,
          notes: `Payment: ${expPaymentMethod}. Vendor: ${expVendor.trim() || 'N/A'}. ${expNotes.trim()}`.trim(),
          submitted_by: staffName,
          approval_status: 'Approved',
        });

        showToast(`Expense of ${formatCurrency(expAmount)} recorded`, 'success');
        setExpTitle('');
        setExpAmount(0);
        setExpVendor('');
        setExpNotes('');
        setActiveRecordAction(null);
      },
      'Recording Farm Expense...',
      `Saving to farm financial accounts`
    );
  };

  // 10. Record Sale - Connected directly to Sale Module on main system
  const [saleGoatTag, setSaleGoatTag] = useState('');
  const [saleBuyerName, setSaleBuyerName] = useState('');
  const [saleAmount, setSaleAmount] = useState<number | ''>('');
  const [saleDate, setSaleDate] = useState(todayStr);
  const [saleError, setSaleError] = useState<string | null>(null);

  const selectedSaleGoat = useMemo(() => {
    if (!saleGoatTag.trim()) return null;
    const cleanInput = saleGoatTag.trim().toUpperCase();
    return goats.find(
      g =>
        g.tag_number.toUpperCase() === cleanInput ||
        g.id === saleGoatTag.trim() ||
        (g.name && g.name.trim().toUpperCase() === cleanInput)
    );
  }, [goats, saleGoatTag]);

  const handleSaleGoatSelect = (tag: string) => {
    setSaleGoatTag(tag);
    setSaleError(null);
  };

  const handleSubmitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleGoatTag.trim()) {
      setSaleError('Please select a goat from the herd.');
      return;
    }

    const trimmedInput = saleGoatTag.trim();
    const existingGoat = goats.find(
      g =>
        g.tag_number.toUpperCase() === trimmedInput.toUpperCase() ||
        g.id === trimmedInput ||
        (g.name && g.name.trim().toLowerCase() === trimmedInput.toLowerCase())
    );

    if (!existingGoat) {
      setSaleError(`Cannot sell goat: "${trimmedInput}" is not in your herd list by Tag ID or Name.`);
      return;
    }

    if (existingGoat.status === 'Sold') {
      setSaleError(
        `Cannot sell goat: Goat ${existingGoat.tag_number}${
          existingGoat.name ? ` (${existingGoat.name})` : ''
        } is already marked as Sold.`
      );
      return;
    }

    if (existingGoat.status === 'Dead' || existingGoat.status === 'Deceased') {
      setSaleError(
        `Cannot sell goat: Goat ${existingGoat.tag_number}${
          existingGoat.name ? ` (${existingGoat.name})` : ''
        } is recorded as Deceased / Dead in farm records.`
      );
      return;
    }

    if (!saleAmount || Number(saleAmount) <= 0) {
      setSaleError('Please enter a valid sale price.');
      return;
    }

    await runWithLoading(
      async () => {
        const costPrice =
          typeof existingGoat.purchase_price === 'number' ? existingGoat.purchase_price : 0;
        const profitLossVal = Number(saleAmount) - costPrice;

        await addSale({
          goat_id: existingGoat.tag_number,
          buyer_name: saleBuyerName.trim() || 'Verified Buyer',
          price: Number(saleAmount),
          sale_date: saleDate || todayStr,
          purchase_price: costPrice,
          profit_loss: profitLossVal,
          seller_name: staffName,
          group: existingGoat.group,
        });

        await updateGoat(existingGoat.id, {
          status: 'Sold',
        });

        await logActivity(
          `Recorded sale of Goat #${existingGoat.tag_number} to ${saleBuyerName.trim() || 'Verified Buyer'}`,
          'General',
          `Amount: ${formatCurrency(Number(saleAmount))} • Profit/Loss: ${
            profitLossVal >= 0 ? '+' : ''
          }${formatCurrency(profitLossVal)}`
        );

        showToast(
          `Goat ${existingGoat.tag_number} sale of ${formatCurrency(
            Number(saleAmount)
          )} recorded! Status updated to Sold.`,
          'success'
        );
        setSaleGoatTag('');
        setSaleBuyerName('');
        setSaleAmount('');
        setSaleError(null);
        setActiveRecordAction(null);
      },
      `Recording sale for #${existingGoat.tag_number}...`,
      `Updating livestock & accounts`
    );
  };

  // -------------------------------------------------------------
  // 4. ALERTS DATA
  // -------------------------------------------------------------
  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);
  const alertsList = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      desc: string;
      urgency: 'high' | 'normal';
      category: string;
    }> = [];

    feeds.forEach(f => {
      if (f.quantity < 50) {
        list.push({
          id: `low-feed-${f.id}`,
          title: `Low Stock: ${f.name}`,
          desc: `Only ${f.quantity} ${f.unit} remaining`,
          urgency: 'high',
          category: 'Inventory',
        });
      }
    });

    pendingTasks.forEach(t => {
      if (t.due_date && t.due_date < todayStr) {
        list.push({
          id: `overdue-${t.id}`,
          title: `Overdue Task: ${t.title}`,
          desc: `Due on ${t.due_date}`,
          urgency: 'high',
          category: 'Tasks',
        });
      }
    });

    return list;
  }, [feeds, pendingTasks, todayStr]);

  const activeAlerts = useMemo(() => {
    return alertsList.filter(a => !dismissedAlerts.includes(a.id));
  }, [alertsList, dismissedAlerts]);

  // Record action menu definition
  const RECORD_ACTION_MENU = [
    {
      id: 'sick' as const,
      label: 'Report Sick',
      icon: Stethoscope,
    },
    {
      id: 'death' as const,
      label: 'Report Death',
      icon: Skull,
    },
    {
      id: 'pre_breeding' as const,
      label: 'Doe Flushing & Buck Prep',
      icon: Sparkles,
    },
    {
      id: 'mating' as const,
      label: 'Log Mating',
      icon: GitMerge,
    },
    {
      id: 'birth' as const,
      label: 'Pregnancy & Kidding (Log Birth)',
      icon: Baby,
    },
    {
      id: 'weigh' as const,
      label: 'Weigh Kids',
      icon: Scale,
    },
    {
      id: 'stock' as const,
      label: 'Use Stock',
      icon: Package,
    },
    {
      id: 'machinery' as const,
      label: 'Machinery',
      icon: Wrench,
    },
    {
      id: 'expense' as const,
      label: 'Log Expense',
      icon: Receipt,
    },
    {
      id: 'sales' as const,
      label: 'Record Sale',
      icon: ShoppingBag,
    },
  ];

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-[#121413] text-stone-900 dark:text-stone-100 pb-24 sm:pb-28 md:pb-32">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#181a19]/95 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 px-4 py-3 shadow-2xs">
        <div className="w-full max-w-2xl lg:max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm sm:text-base shadow-2xs shrink-0">
              SF
            </div>
            <div>
              <h1 className="font-bold text-stone-900 dark:text-stone-100 text-sm sm:text-base leading-tight">
                {farmName || 'Smart Goat Farm'}
              </h1>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Staff: <strong>{staffName}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeRole === 'Owner' && (
              <button
                type="button"
                onClick={() => setActiveRole('Owner')}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer"
              >
                Exit to Owner
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="p-2 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="w-full max-w-2xl lg:max-w-3xl mx-auto px-4 sm:px-6 py-5">
        {/* ========================================================= */}
        {/* TAB 1: TASKS (Daily Tasks Module - Clean & Simple) */}
        {/* ========================================================= */}
        {activeTab === 'tasks' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl">
                <button
                  type="button"
                  id="tab-tasks-pending"
                  onClick={() => setTaskTab('pending')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    taskTab === 'pending'
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Pending ({pendingTasks.length})
                </button>
                <button
                  type="button"
                  id="tab-tasks-recent"
                  onClick={() => setTaskTab('recent')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    taskTab === 'recent'
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Recent ({myRecentActivities.length})
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowAddTaskModal(true)}
                className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Add Task</span>
              </button>
            </div>

            {/* Task list or Recent Personal Activities list */}
            {taskTab === 'pending' ? (
              pendingTasks.length === 0 ? (
                <div className="p-10 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                  <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">No Pending Tasks</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {pendingTasks.map(task => (
                    <div
                      key={task.id}
                      className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                            {task.category}
                          </span>
                          {task.due_date && (
                            <span className="text-[11px] text-stone-500 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {task.due_date}
                            </span>
                          )}
                          {task.urgency === 'urgent' && (
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/50 px-1.5 py-0.5 rounded">
                              Urgent
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-stone-900 dark:text-stone-100 mt-1 leading-snug">
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-stone-500 mt-0.5 line-clamp-1">{task.description}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleTask(task)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Done</span>
                      </button>
                    </div>
                  ))}
                </div>
              )
            ) : (
              /* Strictly Personal Recent Activities (Privacy-Preserved, Max 20) */
              <div className="space-y-3">
                {myRecentActivities.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 space-y-2">
                    <Clock className="w-9 h-9 text-stone-400 mx-auto mb-1" />
                    <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">No Personal Activities Recorded Yet</p>
                    <p className="text-xs text-stone-500 max-w-sm mx-auto">
                      Operations you perform (such as mating records, health checkups, kid weighing, feeding, and task completions) will be logged here in your personal history (max 20).
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {myRecentActivities.map(act => {
                      let timeStr = '';
                      if (act.timestamp) {
                        try {
                          const dateObj = new Date(act.timestamp);
                          const isToday = act.timestamp.startsWith(todayStr);
                          if (isToday) {
                            timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                          } else {
                            timeStr = `${dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' })} • ${dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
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
                              act.category === 'Breeding'
                                ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400'
                                : act.category === 'Health'
                                ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400'
                                : act.category === 'Feed'
                                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400'
                                : act.category === 'Mortality'
                                ? 'bg-stone-100 dark:bg-stone-800 border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                                : 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {act.category === 'Breeding' ? (
                              <GitMerge className="w-4 h-4" />
                            ) : act.category === 'Health' ? (
                              <Stethoscope className="w-4 h-4" />
                            ) : act.category === 'Feed' ? (
                              <Package className="w-4 h-4" />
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
                                  act.category === 'Breeding'
                                    ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                                    : act.category === 'Health'
                                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                                    : act.category === 'Feed'
                                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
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

                            <p className="text-sm font-bold text-stone-900 dark:text-stone-100 mt-1 leading-snug">
                              {formatActionDisplay(act.action)}
                            </p>

                            {act.details && (
                              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 bg-stone-50 dark:bg-stone-800/60 px-2 py-1 rounded-lg border border-stone-200/60 dark:border-stone-800">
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

            {/* Add Task Modal */}
            {showAddTaskModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
                <div className="bg-white dark:bg-stone-900 rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 border border-stone-200 dark:border-stone-800">
                  <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
                    <h3 className="font-bold text-base text-stone-900 dark:text-stone-100 flex items-center gap-2">
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                      <span>Add Farm Task</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowAddTaskModal(false)}
                      className="text-stone-400 hover:text-stone-600 p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleCreateTask} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Task Title *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Clean nursery water troughs"
                        value={newTaskTitle}
                        onChange={e => setNewTaskTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Category
                        </label>
                        <select
                          value={newTaskCategory}
                          onChange={e => setNewTaskCategory(e.target.value as any)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        >
                          <option value="feeding">Feeding</option>
                          <option value="routine">Routine / Cleaning</option>
                          <option value="hoof">Maintenance</option>
                          <option value="farm_record">General</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Due Date
                        </label>
                        <input
                          type="date"
                          value={newTaskDueDate}
                          onChange={e => setNewTaskDueDate(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Description
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Task details..."
                        value={newTaskDesc}
                        onChange={e => setNewTaskDesc(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Save Task
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: GOATS DIRECTORY */}
        {/* ========================================================= */}
        {activeTab === 'goats' && (
          <div className="space-y-3">
            {selectedGoatProfile ? (
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 shadow-2xs space-y-4">
                <button
                  type="button"
                  onClick={() => setSelectedGoatProfile(null)}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Herd</span>
                </button>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 dark:border-stone-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
                        #{selectedGoatProfile.tag_number}
                      </h2>
                      <span className="text-xs font-bold text-stone-600 dark:text-stone-300">
                        Group {selectedGoatProfile.group || 'A'}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {selectedGoatProfile.breed} · {selectedGoatProfile.gender} · Born {selectedGoatProfile.dob}
                    </p>
                  </div>
                  <div className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 self-start">
                    Status: {selectedGoatProfile.status || 'Active'}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60">
                    <span className="text-stone-400 block">Weight</span>
                    <strong className="text-sm text-stone-800 dark:text-stone-200">
                      {selectedGoatProfile.weight_kg ? `${selectedGoatProfile.weight_kg} kg` : '—'}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60">
                    <span className="text-stone-400 block">Dam Tag</span>
                    <strong className="text-sm text-stone-800 dark:text-stone-200">
                      {selectedGoatProfile.dam_tag || '—'}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60">
                    <span className="text-stone-400 block">Sire Tag</span>
                    <strong className="text-sm text-stone-800 dark:text-stone-200">
                      {selectedGoatProfile.sire_tag || '—'}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSickTag(selectedGoatProfile.tag_number);
                      setActiveRecordAction('sick');
                      setActiveTab('record');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Stethoscope className="w-3.5 h-3.5" />
                    <span>Report Sick / Checkup</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDeathTag(selectedGoatProfile.tag_number);
                      setActiveRecordAction('death');
                      setActiveTab('record');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Skull className="w-3.5 h-3.5" />
                    <span>Report Mortality</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search tag, breed, name..."
                      value={goatSearchQuery}
                      onChange={e => setGoatSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs font-medium"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {(['ALL', 'A', 'B', 'C', 'D'] as const).map(grp => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setSelectedGroupFilter(grp)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                          selectedGroupFilter === grp
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-800'
                        }`}
                      >
                        {grp === 'ALL' ? 'All Herd' : `Group ${grp}`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredGoats.map(goat => (
                    <div
                      key={goat.id}
                      onClick={() => setSelectedGoatProfile(goat)}
                      className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 hover:border-emerald-500/50 shadow-2xs cursor-pointer transition-all flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-stone-900 dark:text-stone-100">
                            #{goat.tag_number}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                            Group {goat.group || 'A'}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 mt-0.5">
                          {goat.breed} · {goat.gender} {goat.weight_kg ? `· ${goat.weight_kg}kg` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            (goat.status || 'Active') === 'Active'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                              : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {goat.status || 'Active'}
                        </span>
                        <ChevronRight className="w-4 h-4 text-stone-400" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: RECORD OPERATIONS (VERTICAL PAGE NAVIGATION MODEL) */}
        {/* ========================================================= */}
        {activeTab === 'record' && (
          <div>
            {/* If NO action selected: show the vertical action list */}
            {activeRecordAction === null ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                  {RECORD_ACTION_MENU.map(action => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.id}
                        type="button"
                        onClick={() => setActiveRecordAction(action.id)}
                        className="w-full p-4 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 hover:border-emerald-500 shadow-2xs hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3 text-left active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5 sm:w-5.5 sm:h-5.5 text-emerald-600 dark:text-emerald-400" />
                          </div>
                          <div>
                            <p className="font-bold text-sm text-stone-900 dark:text-stone-100">
                              {action.label}
                            </p>
                          </div>
                        </div>

                        <ChevronRight className="w-5 h-5 text-stone-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* When an action IS selected: render the form AS A DEDICATED FULL PAGE (No buttons at bottom) */
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-5 sm:p-6 shadow-2xs space-y-4">
                {/* Back button header */}
                <button
                  type="button"
                  onClick={() => setActiveRecordAction(null)}
                  className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 cursor-pointer hover:underline"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Record Actions</span>
                </button>

                {/* 1. REPORT SICK / CHECKUP */}
                {activeRecordAction === 'sick' && (
                  <form onSubmit={handleSubmitSickReport} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center gap-2">
                      <Stethoscope className="w-5 h-5 text-emerald-600" />
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Report Sick & Health Checkup
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Goat Tag # *
                        </label>
                        <input
                          type="text"
                          required
                          list="active-goats-list"
                          placeholder="e.g. GT-110"
                          value={sickTag}
                          onChange={e => setSickTag(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm font-semibold"
                        />
                        <datalist id="active-goats-list">
                          {activeHerdGoats.map(g => (
                            <option key={g.id} value={g.tag_number}>
                              #{g.tag_number} - {g.name || g.breed} ({g.status || 'Active'})
                            </option>
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Checkup Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={sickCheckupDate}
                          onChange={e => setSickCheckupDate(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Checkup Type *
                        </label>
                        <select
                          value={sickCheckupType}
                          onChange={e => setSickCheckupType(e.target.value as any)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer font-semibold"
                        >
                          <option value="Illness">Illness / Injury</option>
                          <option value="Routine">Routine Checkup</option>
                          <option value="Deworming">Deworming Check</option>
                          <option value="Observation">General Observation</option>
                          <option value="Pregnancy Check">Pregnancy Check</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Change Animal Status *
                        </label>
                        <select
                          value={sickStatus}
                          onChange={e => setSickStatus(e.target.value as any)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-400 cursor-pointer"
                        >
                          <option value="Observation">Observation</option>
                          <option value="Under Treatment">Under Treatment</option>
                          <option value="Critical">Critical</option>
                          <option value="Quarantine">Quarantine</option>
                          <option value="Deceased">Deceased</option>
                          <option value="Active">Active</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Observed Symptoms
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                        {['Coughing', 'Diarrhea', 'Limping', 'High Fever', 'Off Feed', 'Nasal Discharge', 'Pale Mucosa', 'Bloat', 'Weakness'].map(sym => (
                          <label key={sym} className="flex items-center gap-2 p-2 rounded-lg bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sickSymptoms.includes(sym)}
                              onChange={() => {
                                setSickSymptoms(prev =>
                                  prev.includes(sym) ? prev.filter(s => s !== sym) : [...prev, sym]
                                );
                              }}
                              className="rounded text-emerald-600"
                            />
                            <span>{sym}</span>
                          </label>
                        ))}
                      </div>
                      <input
                        type="text"
                        placeholder="Additional symptoms..."
                        value={sickCustomSymptoms}
                        onChange={e => setSickCustomSymptoms(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs mt-2"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Condition / Diagnosis
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Suspected pneumonia..."
                          value={sickDiagnosis}
                          onChange={e => setSickDiagnosis(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Treatment / Action Given
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Isolated to pen 3..."
                          value={sickTreatment}
                          onChange={e => setSickTreatment(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Save Health Checkup
                    </button>
                  </form>
                )}

                {/* 2. REPORT DEATH - Directly connected to Mortality Module functionality */}
                {activeRecordAction === 'death' && (
                  <form onSubmit={handleSubmitDeathReport} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                          <AlertTriangle className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                            Record Mortality Event
                          </h3>
                          <p className="text-xs text-stone-500">
                            Record deceased animal and notify veterinary officer
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveRecordAction(null)}
                        className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 p-1 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {deathError && (
                      <div className="p-3 bg-rose-50 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{deathError}</span>
                      </div>
                    )}

                    {/* Goat Identification */}
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Deceased Goat Identification *
                      </label>
                      <div className="space-y-2">
                        <div>
                          <span className="text-[11px] text-stone-500 dark:text-stone-400 block mb-1">
                            Select active goat from herd:
                          </span>
                          <select
                            value={selectedMortalityGoat ? selectedMortalityGoat.tag_number : ''}
                            onChange={e => {
                              if (e.target.value) handleSelectMortalityGoat(e.target.value);
                            }}
                            className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500 font-mono text-xs"
                          >
                            <option value="">-- Choose active goat from herd --</option>
                            {goats
                              .filter(g => g.status !== 'Dead' && g.status !== 'Deceased' && g.status !== 'Sold')
                              .map(g => (
                                <option key={g.id} value={g.tag_number}>
                                  {g.tag_number} - {g.name || g.breed} ({g.gender})
                                </option>
                              ))}
                          </select>
                        </div>

                        <div>
                          <span className="text-[11px] text-stone-500 dark:text-stone-400 block mb-1">
                            Or enter/confirm goat tag number *:
                          </span>
                          <input
                            type="text"
                            required
                            placeholder="e.g. LF-2024-099"
                            value={deathTag}
                            onChange={e => handleSelectMortalityGoat(e.target.value.toUpperCase())}
                            className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white font-mono text-xs focus:ring-2 focus:ring-rose-500 font-semibold"
                          />
                        </div>

                        {selectedMortalityGoat && (
                          <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-900 dark:text-rose-200 flex items-center justify-between">
                            <span className="font-semibold">
                              #{selectedMortalityGoat.tag_number}{' '}
                              {selectedMortalityGoat.name ? `• ${selectedMortalityGoat.name}` : ''} •{' '}
                              {selectedMortalityGoat.breed} ({selectedMortalityGoat.gender})
                            </span>
                            <span className="text-[11px] font-mono bg-rose-100 dark:bg-rose-900/60 px-2 py-0.5 rounded-md text-rose-800 dark:text-rose-300">
                              Status: {selectedMortalityGoat.status || 'Active'}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Date & Cause */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Date of Death *
                        </label>
                        <input
                          type="date"
                          value={deathDate}
                          onChange={e => setDeathDate(e.target.value)}
                          required
                          className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500 font-mono text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Primary Cause of Mortality *
                        </label>
                        <select
                          value={deathCause}
                          onChange={e => setDeathCause(e.target.value)}
                          required
                          className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500 text-xs"
                        >
                          <option value="Pneumonia">Pneumonia (Respiratory)</option>
                          <option value="Enterotoxemia (Pulpy Kidney)">Enterotoxemia (Pulpy Kidney)</option>
                          <option value="Parasites / Barber Pole (Anemia)">Parasites / Barber Pole (Anemia)</option>
                          <option value="Coccidiosis (Scours)">Coccidiosis (Scours)</option>
                          <option value="Dystocia / Kidding Complication">Dystocia / Kidding Complication</option>
                          <option value="Bloat / Acidosis">Bloat / Acidosis</option>
                          <option value="Trauma / Predator / Injury">Trauma / Predator / Injury</option>
                          <option value="Neonatal Starvation / Weak Kid">Neonatal Starvation / Weak Kid</option>
                          <option value="Caprine Arthritis Encephalitis (CAE)">Caprine Arthritis Encephalitis (CAE)</option>
                          <option value="Caseous Lymphadenitis (CL)">Caseous Lymphadenitis (CL)</option>
                          <option value="Old Age / Natural">Old Age / Natural</option>
                          <option value="Other">Other (Custom Specification)</option>
                        </select>
                      </div>
                    </div>

                    {/* Custom Cause if "Other" is chosen */}
                    {deathCause === 'Other' && (
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Specify Custom Cause of Death *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Enter specific cause observation..."
                          value={deathCustomCause}
                          onChange={e => setDeathCustomCause(e.target.value)}
                          className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500 text-xs"
                        />
                      </div>
                    )}

                    {/* Age and Weight */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Age at Death
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. 14 months, 2 yrs"
                          value={deathAge}
                          onChange={e => setDeathAge(e.target.value)}
                          className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500 font-mono text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Weight at Death (kg)
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          placeholder="e.g. 32.5"
                          value={deathWeight}
                          onChange={e =>
                            setDeathWeight(e.target.value ? parseFloat(e.target.value) : '')
                          }
                          className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500 font-mono text-xs"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Record Mortality Event
                    </button>
                  </form>
                )}

                {/* 3. DOE FLUSHING & BUCK PREP (PRE-BREEDING SUBPAGE) */}
                {activeRecordAction === 'pre_breeding' && (
                  <div className="-mx-5 -my-5 sm:-mx-6 sm:-my-6">
                    <BreedingEstimatorView initialTab="pre_breeding" />
                  </div>
                )}

                {/* 4. MATING & BREEDING SUBPAGE */}
                {activeRecordAction === 'mating' && (
                  <div className="-mx-5 -my-5 sm:-mx-6 sm:-my-6">
                    <BreedingEstimatorView initialTab="mating_breeding" />
                  </div>
                )}

                {/* 5. PREGNANCY & KIDDING SUBPAGE */}
                {activeRecordAction === 'birth' && (
                  <div className="-mx-5 -my-5 sm:-mx-6 sm:-my-6">
                    <BreedingEstimatorView initialTab="pregnancy_kidding" />
                  </div>
                )}

                {/* 6. WEIGH KIDS */}
                {activeRecordAction === 'weigh' && (
                  <div className="space-y-3">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Scale className="w-5 h-5 text-emerald-600" />
                        <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                          Kids Weight Registry
                        </h3>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Search kid tag..."
                          value={kidRegistrySearch}
                          onChange={e => setKidRegistrySearch(e.target.value)}
                          className="px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs"
                        />
                        <select
                          value={kidGenderFilter}
                          onChange={e => setKidGenderFilter(e.target.value as any)}
                          className="px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold"
                        >
                          <option value="All">All</option>
                          <option value="Female">Female</option>
                          <option value="Male">Male</option>
                        </select>
                      </div>
                    </div>

                    {nurseryKids.length === 0 ? (
                      <div className="p-8 text-center bg-stone-50 dark:bg-stone-800/40 rounded-xl">
                        <p className="font-bold text-stone-600 dark:text-stone-400 text-sm">No Kids in Registry</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-stone-200 dark:border-stone-800 text-stone-500 font-semibold">
                              <th className="py-2 px-3">Tag</th>
                              <th className="py-2 px-3">Dam</th>
                              <th className="py-2 px-3">Gender</th>
                              <th className="py-2 px-3">Birth Wt</th>
                              <th className="py-2 px-3">Current Wt</th>
                              <th className="py-2 px-3 text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100 dark:divide-stone-800/60">
                            {nurseryKids.map(kid => {
                              const isEditing = editingKidWeightId === kid.id;
                              const currentWeight = kid.thirty_day_weight_kg || kid.birth_weight_kg || 0;
                              return (
                                <tr key={kid.id} className="hover:bg-stone-50 dark:hover:bg-stone-800/40">
                                  <td className="py-2.5 px-3 font-bold text-stone-900 dark:text-stone-100">
                                    #{kid.kid_tag}
                                  </td>
                                  <td className="py-2.5 px-3 text-stone-500">
                                    {kid.dam_tag ? `#${kid.dam_tag}` : '—'}
                                  </td>
                                  <td className="py-2.5 px-3">{kid.gender}</td>
                                  <td className="py-2.5 px-3">{kid.birth_weight_kg} kg</td>
                                  <td className="py-2.5 px-3 font-bold text-emerald-700 dark:text-emerald-400">
                                    {currentWeight} kg
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    {isEditing ? (
                                      <div className="flex items-center justify-end gap-1.5">
                                        <input
                                          type="number"
                                          step="0.1"
                                          value={newKidWeightVal}
                                          onChange={e => setNewKidWeightVal(parseFloat(e.target.value))}
                                          className="w-16 px-2 py-1 bg-white dark:bg-stone-800 border border-emerald-500 rounded text-xs font-bold text-right"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => handleSaveKidWeight(kid, newKidWeightVal)}
                                          className="px-2 py-1 bg-emerald-600 text-white rounded text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                                        >
                                          Save
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setEditingKidWeightId(null)}
                                          className="p-1 text-stone-400 cursor-pointer"
                                        >
                                          <X className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingKidWeightId(kid.id);
                                          setNewKidWeightVal(currentWeight || 5.0);
                                        }}
                                        className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 hover:bg-emerald-600 hover:text-white text-stone-700 dark:text-stone-300 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                                      >
                                        Edit Weight
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {/* 7. USE STOCK */}
                {activeRecordAction === 'stock' && (
                  <form onSubmit={handleSubmitStockUsage} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center gap-2">
                      <Package className="w-5 h-5 text-emerald-600" />
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Use Stock & Inputs
                      </h3>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {[
                        { id: 'feed', label: 'Feeds' },
                        { id: 'input', label: 'Farm Inputs' },
                        { id: 'medication', label: 'Vet Supplies' },
                        { id: 'fodder', label: 'Fodder Cut' },
                      ].map(t => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setStockCategory(t.id as any);
                            setStockItemId('');
                          }}
                          className={`py-2 px-2.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            stockCategory === t.id
                              ? 'bg-emerald-600 text-white shadow-2xs'
                              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Select Item *
                      </label>
                      <select
                        required
                        value={stockItemId}
                        onChange={e => setStockItemId(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer font-semibold"
                      >
                        <option value="">Select Item...</option>
                        {stockCategory === 'feed' &&
                          feeds.map(f => (
                            <option key={f.id} value={f.id}>
                              {f.name} ({f.quantity} {f.unit} in stock)
                            </option>
                          ))}
                        {stockCategory === 'input' &&
                          farmInputs.map(i => (
                            <option key={i.id} value={i.id}>
                              {i.name} ({i.quantity} {i.unit} in stock)
                            </option>
                          ))}
                        {stockCategory === 'medication' &&
                          medications.map(m => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.quantity ?? 0} in stock)
                            </option>
                          ))}
                        {stockCategory === 'fodder' &&
                          fodder.map(f => (
                            <option key={f.id} value={f.id}>
                              {f.name} ({f.quantity || 0} {f.unit || 'kg'} in stock)
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Quantity to Deduct *
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          required
                          value={stockQuantity}
                          onChange={e => setStockQuantity(parseFloat(e.target.value))}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Purpose / Target Pen
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Pen 2 morning feed"
                          value={stockPurpose}
                          onChange={e => setStockPurpose(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Deduct Stock
                    </button>
                  </form>
                )}

                {/* 8. MACHINERY */}
                {activeRecordAction === 'machinery' && (
                  <form onSubmit={handleSubmitMachineReport} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center gap-2">
                      <Wrench className="w-5 h-5 text-emerald-600" />
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Machinery & Equipment Log
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Select Machine *
                        </label>
                        <select
                          required
                          value={machineId}
                          onChange={e => setMachineId(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          <option value="">Select Equipment...</option>
                          {machinery.map(m => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.status})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Log Type *
                        </label>
                        <select
                          value={machineActionType}
                          onChange={e => setMachineActionType(e.target.value as any)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer font-semibold"
                        >
                          <option value="Fault">Report Fault / Breakdown</option>
                          <option value="Service">Log Service Completed</option>
                          <option value="Usage">Operating Hours & Fuel</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Operating Hours Run
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={machineHours}
                          onChange={e => setMachineHours(parseFloat(e.target.value))}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Fuel Added (Liters)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          value={machineFuelLiters}
                          onChange={e => setMachineFuelLiters(parseFloat(e.target.value))}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Details
                      </label>
                      <input
                        type="text"
                        placeholder="Details..."
                        value={machineDesc}
                        onChange={e => setMachineDesc(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Save Equipment Log
                    </button>
                  </form>
                )}

                {/* 9. LOG EXPENSE */}
                {activeRecordAction === 'expense' && (
                  <form onSubmit={handleSubmitExpense} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center gap-2">
                      <Receipt className="w-5 h-5 text-emerald-600" />
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Log Farm Expense
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Expense Category *
                        </label>
                        <select
                          value={expCategory}
                          onChange={e => setExpCategory(e.target.value as any)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer font-semibold"
                        >
                          <option value="Feed">Feed & Forage</option>
                          <option value="Vet">Veterinary & Health</option>
                          <option value="Equipment">Equipment & Machinery</option>
                          <option value="Labor">Farm Staff & Labor</option>
                          <option value="Other">Other Operating Cost</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Amount ({currency}) *
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={expAmount}
                          onChange={e => setExpAmount(parseFloat(e.target.value) || 0)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Expense Title *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Dairy Meal 5 bags"
                        value={expTitle}
                        onChange={e => setExpTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Payment Method
                        </label>
                        <select
                          value={expPaymentMethod}
                          onChange={e => setExpPaymentMethod(e.target.value as any)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer font-semibold"
                        >
                          <option value="Cash">Cash</option>
                          <option value="M-Pesa">M-Pesa</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Date
                        </label>
                        <input
                          type="date"
                          value={expDate}
                          onChange={e => setExpDate(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Vendor
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Agrovet"
                          value={expVendor}
                          onChange={e => setExpVendor(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Submit Expense
                    </button>
                  </form>
                )}

                {/* 10. RECORD SALE - Directly connected to Sale Module on main system */}
                {activeRecordAction === 'sales' && (
                  <form onSubmit={handleSubmitSale} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <TrendingUp className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                            Log Farm Revenue / Sale
                          </h3>
                          <p className="text-xs text-stone-500">
                            Record animal sale proceeds and update herd status to Sold
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveRecordAction(null)}
                        className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 p-1 cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {saleError && (
                      <div className="p-3 bg-rose-50 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{saleError}</span>
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                          Select Goat from Herd to Sell *
                        </label>
                        <span className="text-[11px] text-stone-500 font-medium">
                          {goats.filter(g => g.status !== 'Sold' && g.status !== 'Dead' && g.status !== 'Deceased').length} available to sell
                        </span>
                      </div>

                      {goats.length === 0 ? (
                        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300">
                          ⚠️ No goats currently registered in your herd. Please add goats first before recording sales.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <select
                            id="input-revenue-goat-id"
                            value={selectedSaleGoat ? selectedSaleGoat.tag_number : ''}
                            onChange={e => handleSaleGoatSelect(e.target.value)}
                            className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono"
                          >
                            <option value="">-- Choose Goat from Herd --</option>
                            {goats.map(g => (
                              <option
                                key={g.id}
                                value={g.tag_number}
                                disabled={g.status === 'Sold' || g.status === 'Dead' || g.status === 'Deceased'}
                              >
                                {g.tag_number} {g.name ? `(${g.name})` : ''} - {g.breed} [{g.status || 'Active'}]{g.status === 'Sold' ? ' — Sold' : (g.status === 'Dead' || g.status === 'Deceased') ? ' — Deceased (Dead)' : ''}
                              </option>
                            ))}
                          </select>

                          <input
                            type="text"
                            placeholder="Or enter Goat ID or Name..."
                            value={saleGoatTag}
                            onChange={e => handleSaleGoatSelect(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600 font-mono font-semibold"
                          />

                          {selectedSaleGoat && (
                            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold">
                                #{selectedSaleGoat.tag_number} {selectedSaleGoat.name ? `• ${selectedSaleGoat.name}` : ''} • {selectedSaleGoat.breed}
                              </span>
                              <div className="flex items-center gap-2">
                                {typeof selectedSaleGoat.purchase_price === 'number' && selectedSaleGoat.purchase_price > 0 && (
                                  <span className="text-[11px] text-stone-500 dark:text-stone-400">
                                    Cost: {formatCurrency(selectedSaleGoat.purchase_price)}
                                  </span>
                                )}
                                <span className="text-[11px] font-mono bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 rounded-md text-emerald-800 dark:text-emerald-300">
                                  Status: {selectedSaleGoat.status || 'Active'}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Buyer Name / Client *
                      </label>
                      <input
                        id="input-revenue-buyer"
                        type="text"
                        required
                        value={saleBuyerName}
                        onChange={e => {
                          setSaleBuyerName(e.target.value);
                          setSaleError(null);
                        }}
                        placeholder="e.g. David Mwangi or Rift Valley Livestock"
                        className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Sale Price ({currency}) *
                        </label>
                        <input
                          id="input-revenue-price"
                          type="number"
                          min="1"
                          required
                          value={saleAmount}
                          onChange={e => {
                            setSaleAmount(e.target.value ? parseFloat(e.target.value) : '');
                            setSaleError(null);
                          }}
                          placeholder="e.g. 28000"
                          className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600 font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Sale Date *
                        </label>
                        <input
                          id="input-revenue-date"
                          type="date"
                          required
                          value={saleDate}
                          onChange={e => setSaleDate(e.target.value)}
                          className="w-full px-3 py-2 text-xs sm:text-sm bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-xl text-stone-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>

                    {/* Projected Profit / Loss Display */}
                    {selectedSaleGoat && typeof selectedSaleGoat.purchase_price === 'number' && Number(saleAmount) > 0 && (
                      <div
                        className={`p-3 rounded-xl border flex items-center justify-between text-xs font-bold ${
                          Number(saleAmount) - selectedSaleGoat.purchase_price >= 0
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                        }`}
                      >
                        <span>Projected Financial Return:</span>
                        <span className="text-sm font-mono">
                          {Number(saleAmount) - selectedSaleGoat.purchase_price >= 0 ? '+' : ''}
                          {formatCurrency(Number(saleAmount) - selectedSaleGoat.purchase_price)}
                        </span>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Record Farm Sale
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: ALERTS */}
        {/* ========================================================= */}
        {activeTab === 'alerts' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-stone-500">
              <span>{activeAlerts.length} notices</span>
              {activeAlerts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDismissedAlerts(alertsList.map(a => a.id))}
                  className="font-bold text-emerald-600 hover:underline cursor-pointer"
                >
                  Mark All Read
                </button>
              )}
            </div>

            {activeAlerts.length === 0 ? (
              <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">No Unread Alerts</p>
              </div>
            ) : (
              <div className="space-y-2">
                {activeAlerts.map(alert => (
                  <div
                    key={alert.id}
                    className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase text-stone-400">{alert.category}</span>
                      <p className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate mt-0.5">
                        {alert.title}
                      </p>
                      <p className="text-xs text-stone-500 mt-0.5">{alert.desc}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDismissedAlerts(prev => [...prev, alert.id])}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 transition-colors shrink-0 cursor-pointer"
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

      {/* Frontline Mobile & Tablet Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#181a19]/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 py-2 sm:py-3 px-3 sm:px-6 shadow-lg">
        <div className="w-full max-w-2xl lg:max-w-3xl mx-auto flex items-center justify-around">
          <button
            type="button"
            onClick={() => {
              setActiveTab('tasks');
              setActiveRecordAction(null);
            }}
            className={`flex flex-col items-center gap-1 text-[11px] sm:text-xs font-bold cursor-pointer transition-colors px-3 py-1 rounded-xl ${
              activeTab === 'tasks' ? 'text-emerald-600 dark:text-emerald-400 font-extrabold' : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            <div className="relative">
              <CheckSquare className="w-5 h-5 sm:w-6 sm:h-6" />
              {pendingTasks.length > 0 && (
                <span className="absolute -top-1 -right-2 px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-emerald-600 text-white leading-none">
                  {pendingTasks.length}
                </span>
              )}
            </div>
            <span>Tasks</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('goats');
              setSelectedGoatProfile(null);
              setActiveRecordAction(null);
            }}
            className={`flex flex-col items-center gap-1 text-[11px] sm:text-xs font-bold cursor-pointer transition-colors px-3 py-1 rounded-xl ${
              activeTab === 'goats' ? 'text-emerald-600 dark:text-emerald-400 font-extrabold' : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            <Search className="w-5 h-5 sm:w-6 sm:h-6" />
            <span>Goats</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('record');
            }}
            className={`flex flex-col items-center gap-1 text-[11px] sm:text-xs font-bold cursor-pointer transition-colors px-3 py-1 rounded-xl ${
              activeTab === 'record' ? 'text-emerald-600 dark:text-emerald-400 font-extrabold' : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            <PlusCircle className="w-5 h-5 sm:w-6 sm:h-6" />
            <span>Record</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('alerts');
              setActiveRecordAction(null);
            }}
            className={`relative flex flex-col items-center gap-1 text-[11px] sm:text-xs font-bold cursor-pointer transition-colors px-3 py-1 rounded-xl ${
              activeTab === 'alerts' ? 'text-emerald-600 dark:text-emerald-400 font-extrabold' : 'text-stone-500 hover:text-stone-700 dark:hover:text-stone-300'
            }`}
          >
            <div className="relative">
              <Bell className="w-5 h-5 sm:w-6 sm:h-6" />
              {activeAlerts.length > 0 && (
                <span className="absolute -top-1 -right-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white dark:ring-stone-900" />
              )}
            </div>
            <span>Alerts</span>
          </button>
        </div>
      </nav>

      {/* Record Kidding & Delivery Modal for Pregnant Doe */}
      {selectedBreedingForDelivery && (
        <RecordKiddingModal
          isOpen={Boolean(selectedBreedingForDelivery)}
          onClose={() => setSelectedBreedingForDelivery(null)}
          breedingRecord={selectedBreedingForDelivery}
          onSuccess={() => {
            setSelectedBreedingForDelivery(null);
            showToast('Delivery and newborn kids saved successfully!', 'success');
          }}
        />
      )}
    </div>
  );
};
