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
  CalendarCheck,
  AlertCircle,
  AlertTriangle,
  Plus,
  TrendingUp,
  ShieldAlert,
} from 'lucide-react';
import { RecordKiddingModal } from '../components/RecordKiddingModal';
import { AnimalRecordDetailModal } from '../components/AnimalRecordDetailModal';
import {
  getActiveConfirmedPregnancies,
  getGroupBadgeStyle,
  parseGoatGroup,
  getPermittedMatingGroups,
  isBreedingEligible,
} from '../utils/breedingHelper';
import { formatGoatAge } from '../utils/dateHelper';
import { getDailyFarmOperationTasks } from '../utils/taskHelper';
import { BreedingEstimatorView } from './BreedingEstimatorView';
import { FrontlineHeroBanner } from '../components/FrontlineHeroBanner';
import { FrontlineAnimalSearchPane } from '../components/FrontlineAnimalSearchPane';
import { GoatHeadIcon } from '../components/GoatHeadIcon';
import { PageSkeleton } from '../components/PageSkeleton';
import { TopProgressBar, PullToRefresh } from '../components/loaders';
import {
  getSoldOrDeadIdentifiers,
  isIdentifierSoldOrDead,
  isGoatStatusExited,
} from '../utils/healthMetricsHelper';

export const StaffFrontlineView: React.FC = () => {
  const {
    farmName,
    user,
    activeStaffUser,
    activeRole,
    setActiveRole,
    logout,
    goats,
    addGoat,
    updateGoat,
    addGoatWeightRecord,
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
    addFeed,
    restockFeed,
    updateFeed,
    fodder,
    consumeFodder,
    harvestFodder,
    farmInputs,
    addFarmInput,
    restockFarmInput,
    updateFarmInput,
    medications,
    addMedication,
    restockMedication,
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
    recordsLoaded,
    refreshFromFirebase,
  } = useFarm();

  const { showToast } = useToast();
  const { loadingState, runWithLoading } = useActionLoading();
  const { currency, formatCurrency } = useUnits();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handlePullRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await refreshFromFirebase();
      showToast(res.message, res.success ? 'success' : 'warning');
    } catch {
      showToast('Unable to refresh farm records right now.', 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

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
    | 'expense';

  const [activeRecordAction, setActiveRecordAction] = useState<RecordSubAction | null>(null);

  // Sub-page in "Goats": selected goat profile
  const [selectedGoatProfile, setSelectedGoatProfile] = useState<GoatRecord | null>(null);
  const [goatSearchQuery, setGoatSearchQuery] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('ALL');

  // Goats page subtab: 'goats' vs 'kids'
  const [goatPageTab, setGoatPageTab] = useState<'goats' | 'kids'>('goats');
  const [selectedKidProfile, setSelectedKidProfile] = useState<KidGrowthRecord | null>(null);
  const [kidGenderTabFilter, setKidGenderTabFilter] = useState<'All' | 'Female' | 'Male'>('All');

  // Weight Logging Subtab (Goats vs Kids)
  const [weightSectionTab, setWeightSectionTab] = useState<'goats' | 'kids'>('goats');
  const [goatWeightSearch, setGoatWeightSearch] = useState('');
  const [editingGoatWeightId, setEditingGoatWeightId] = useState<string | null>(null);
  const [newGoatWeightVal, setNewGoatWeightVal] = useState<number>(0);
  const [newGoatWeightDate, setNewGoatWeightDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [newKidWeightDate, setNewKidWeightDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [fullDetailGoat, setFullDetailGoat] = useState<GoatRecord | null>(null);
  const [selectedSearchActionTag, setSelectedSearchActionTag] = useState<string | null>(null);

  const staffName = activeStaffUser?.full_name || 'Staff';
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const [hasOwnerReminder, setHasOwnerReminder] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('sgm_report_reminder_staff');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.date === todayStr;
      }
    } catch {}
    return false;
  });

  // -------------------------------------------------------------
  // 1. TASKS: Daily Operations & Routine Checklist
  // -------------------------------------------------------------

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

  // Real-time set of sold and dead animals - strictly excluded from all frontline daily tasks & actions
  const soldAndDeadGoatKeys = useMemo(
    () => getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords),
    [goats, sales, mortalities, kidGrowthRecords]
  );

  const isGoatExited = (g: GoatRecord) =>
    isGoatStatusExited(g.status, g.death_date) ||
    isIdentifierSoldOrDead(g.tag_number, soldAndDeadGoatKeys) ||
    isIdentifierSoldOrDead(g.id, soldAndDeadGoatKeys);

  const isTaskForSoldOrDeadGoat = (t: FarmTaskItem): boolean => {
    if (t.goat_id && isIdentifierSoldOrDead(t.goat_id, soldAndDeadGoatKeys)) {
      return true;
    }
    const text = `${t.title || ''} ${t.description || ''}`.toUpperCase();
    for (const key of soldAndDeadGoatKeys) {
      if (key && key.length >= 3) {
        const regex = new RegExp(`(^|[^A-Z0-9])#?${key.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}([^A-Z0-9]|$)`, 'i');
        if (regex.test(text)) return true;
      }
    }
    return false;
  };

  const isQuarantineTask = (t: FarmTaskItem): boolean => {
    const text = `${t.title || ''} ${t.description || ''} ${t.category || ''} ${t.tag || ''}`.toLowerCase();
    return text.includes('quarant');
  };

  const quarantineGoats = useMemo(() => {
    return goats.filter(g => !isGoatExited(g) && (g.status || '').toLowerCase() === 'quarantine');
  }, [goats, soldAndDeadGoatKeys]);

  const quarantineTasks = useMemo(() => {
    return farmTasks.filter(t => !isTaskForSoldOrDeadGoat(t) && isQuarantineTask(t) && !t.is_completed);
  }, [farmTasks, soldAndDeadGoatKeys]);

  const hasActiveQuarantine = quarantineGoats.length > 0 || quarantineTasks.length > 0;
  const isQuarantineOverdue = quarantineTasks.some(t => t.due_date && t.due_date < todayStr);

  const staffDailyTasks = useMemo(() => {
    // 1. Base 5 autogenerated daily operational chores for today
    const standardDailyChores = getDailyFarmOperationTasks(todayStr, false);
    const taskMap = new Map<string, FarmTaskItem>();
    for (const c of standardDailyChores) {
      taskMap.set((c.title || '').trim().toLowerCase(), c);
    }

    // 2. Filter farmTasks for staff tasks strictly for today
    const filtered = farmTasks.filter(t => {
      if (isMedicalTask(t) || isTaskForSoldOrDeadGoat(t)) return false;
      const titleLower = (t.title || '').trim().toLowerCase();
      if (titleLower === 'farm task' || titleLower === 'sample task' || titleLower === 'test task') return false;
      // Strictly today's tasks - exclude past overdue tasks and future scheduled tasks
      if (t.due_date && t.due_date !== todayStr) return false;
      if (isQuarantineTask(t)) {
        if (
          t.id.startsWith('task-quarantine-') ||
          t.id.startsWith('daily-chore-quarantine-') ||
          titleLower.includes('daily quarantine protocol') ||
          titleLower.includes('quarantine 7-day') ||
          titleLower.includes('quarantine 14-day')
        ) {
          return false;
        }
      }
      return true;
    });

    // 3. Merge farmTasks into taskMap, preserving completed state in real time
    for (const t of filtered) {
      const norm = (t.title || '').trim().toLowerCase();
      if (!taskMap.has(norm)) {
        taskMap.set(norm, t);
      } else if (t.is_completed) {
        taskMap.set(norm, t);
      }
    }

    return Array.from(taskMap.values());
  }, [farmTasks, soldAndDeadGoatKeys, todayStr]);

  const pendingTasks = useMemo(() => {
    return staffDailyTasks.filter(t => !t.is_completed);
  }, [staffDailyTasks]);

  const overdueTasks = useMemo(() => {
    return pendingTasks.filter(t => t.due_date && t.due_date < todayStr);
  }, [pendingTasks, todayStr]);

  const totalPendingDisplayCount = pendingTasks.length;
  const totalOverdueDisplayCount = overdueTasks.length;

  const sortedPendingTasks = useMemo(() => {
    return [...pendingTasks].sort((a, b) => {
      const aOverdue = a.due_date && a.due_date < todayStr ? 1 : 0;
      const bOverdue = b.due_date && b.due_date < todayStr ? 1 : 0;
      if (aOverdue !== bOverdue) return bOverdue - aOverdue; // overdue tasks at the top
      return (a.due_date || '').localeCompare(b.due_date || '');
    });
  }, [pendingTasks, todayStr]);

  const getDaysDiff = (dateStr?: string): number => {
    if (!dateStr) return 0;
    try {
      const target = new Date(dateStr).getTime();
      const current = new Date(todayStr).getTime();
      return Math.round((target - current) / (1000 * 60 * 60 * 24));
    } catch {
      return 0;
    }
  };

  // Future scheduled tasks assigned to Staff by the owner or management
  const staffScheduledTasks = useMemo(() => {
    const list: FarmTaskItem[] = [];
    const seenIds = new Set<string>();

    (farmTasks || []).forEach(t => {
      if (!t || t.is_completed) return;
      if (!t.due_date || t.due_date <= todayStr) return;
      if (isMedicalTask(t) || isTaskForSoldOrDeadGoat(t)) return;

      const isDirectedToStaff =
        t.assigned_to_role === 'Staff' ||
        t.assigned_to_role === 'All' ||
        !t.assigned_to_role ||
        (t.assigned_to_name && (
          t.assigned_to_name.trim().toLowerCase() === staffName.trim().toLowerCase() ||
          t.assigned_to_name.trim().toLowerCase() === (activeStaffUser?.username || '').trim().toLowerCase()
        ));

      if (isDirectedToStaff && !seenIds.has(t.id)) {
        seenIds.add(t.id);
        list.push(t);
      }
    });

    // Upcoming Maternity Pen Preparation tasks (within 7 days of delivery)
    breeding.forEach(b => {
      if (b.status === 'Delivered' || b.status === 'Failed' || !b.expected_birth) return;
      if (isIdentifierSoldOrDead(b.female_id, soldAndDeadGoatKeys)) return;
      const dueInDays = Math.ceil((new Date(b.expected_birth).getTime() - new Date(todayStr).getTime()) / (1000 * 60 * 60 * 24));
      if (dueInDays > 7 || dueInDays <= 0) return;

      const prepDate = new Date(new Date(b.expected_birth).getTime() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      if (prepDate > todayStr) {
        const id = `task-maternity-prep-${b.female_id}-${b.id}`;
        if (!seenIds.has(id)) {
          seenIds.add(id);
          list.push({
            id,
            title: `Prepare Maternity Pen for Doe ${b.female_id}`,
            goat_id: b.female_id,
            tag: 'Gestation',
            category: 'breeding',
            assigned_to_role: 'Staff',
            due_date: prepDate,
            urgency: 'upcoming',
            description: `Disinfect kidding stall, provide clean dry bedding, and check heat lamps before expected birth on ${b.expected_birth}.`,
            is_important: true,
            is_completed: false,
            created_at: b.mating_date || todayStr,
          });
        }
      }
    });

    return list.sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));
  }, [farmTasks, breeding, soldAndDeadGoatKeys, todayStr, staffName, activeStaffUser]);

  const handleToggleTask = async (task: FarmTaskItem) => {
    // Timing validation when marking task complete
    if (!task.is_completed) {
      // 1. Future scheduled routines/tasks cannot be marked done before that day arrives
      if (task.due_date && task.due_date > todayStr) {
        showToast('Can only be completed on the scheduled date', 'error');
        return;
      }

      // 2. Evening lockdown tasks can only be completed at the end of the day (from 5:30 PM)
      // Morning and daytime chores (feeding, cleaning, kid care, etc.) can be marked done realistically in the morning or afternoon
      const isDueToday = !task.due_date || task.due_date === todayStr;
      if (isDueToday) {
        const titleLower = (task.title || '').toLowerCase();
        const isEveningTask =
          titleLower.includes('evening') ||
          titleLower.includes('lockdown') ||
          titleLower.includes('night') ||
          titleLower.includes('pen lockdown');

        if (isEveningTask) {
          const now = new Date();
          const currentHour = now.getHours();
          const currentMin = now.getMinutes();
          if (currentHour < 17 || (currentHour === 17 && currentMin < 30)) {
            showToast('Can only be completed at the end of the day', 'error');
            return;
          }
        }
      }
    }

    await runWithLoading(
      async () => {
        await toggleTaskDone(task.id, !task.is_completed, task.title, staffName);
        showToast(task.is_completed ? 'Task reopened' : 'Task completed', 'success');
      },
      task.is_completed ? 'Reopening Task...' : 'Completing Task...',
      task.title
    );
  };

  // -------------------------------------------------------------
  // 2. GOATS: Search and Details
  // -------------------------------------------------------------
  const filteredGoats = useMemo(() => {
    return goats.filter(g => {
      if (isGoatExited(g)) return false;
      const cleanQ = goatSearchQuery.trim().toLowerCase();
      const matchSearch =
        !cleanQ ||
        g.tag_number.toLowerCase().includes(cleanQ) ||
        (g.name && g.name.toLowerCase().includes(cleanQ)) ||
        (g.breed && g.breed.toLowerCase().includes(cleanQ));
      const matchGroup = selectedGroupFilter === 'ALL' || (g.group || '').toUpperCase() === selectedGroupFilter;
      return matchSearch && matchGroup;
    });
  }, [goats, goatSearchQuery, selectedGroupFilter, soldAndDeadGoatKeys]);

  const activeHerdGoats = useMemo(() => {
    return goats.filter(g => !isGoatExited(g) && g.status !== 'Awaiting Vet' && !g.awaiting_vet_confirmation);
  }, [goats, soldAndDeadGoatKeys]);

  const availableKids = useMemo(() => {
    return (kidGrowthRecords || []).filter(k => {
      if (
        isGoatStatusExited(k.status) ||
        isIdentifierSoldOrDead(k.kid_tag, soldAndDeadGoatKeys) ||
        isIdentifierSoldOrDead(k.id, soldAndDeadGoatKeys)
      ) {
        return false;
      }
      return true;
    });
  }, [kidGrowthRecords, soldAndDeadGoatKeys]);

  const filteredKids = useMemo(() => {
    const cleanQ = goatSearchQuery.trim().toLowerCase();
    return availableKids.filter(k => {
      const matchSearch =
        !cleanQ ||
        k.kid_tag.toLowerCase().includes(cleanQ) ||
        (k.kid_name && k.kid_name.toLowerCase().includes(cleanQ)) ||
        (k.breed && k.breed.toLowerCase().includes(cleanQ)) ||
        (k.dam_tag && k.dam_tag.toLowerCase().includes(cleanQ));
      const matchGender = kidGenderTabFilter === 'All' || k.gender === kidGenderTabFilter;
      return matchSearch && matchGender;
    });
  }, [availableKids, goatSearchQuery, kidGenderTabFilter]);

  const doesHerd = useMemo(() => {
    return goats.filter(g => g.gender === 'Female' && !isGoatExited(g) && g.status !== 'Awaiting Vet' && !g.awaiting_vet_confirmation);
  }, [goats, soldAndDeadGoatKeys]);

  const bucksHerd = useMemo(() => {
    return goats.filter(g => g.gender === 'Male' && !isGoatExited(g) && g.status !== 'Awaiting Vet' && !g.awaiting_vet_confirmation);
  }, [goats, soldAndDeadGoatKeys]);

  const handleSaveGoatWeight = async (goat: GoatRecord, weight: number, date?: string) => {
    if (isGoatExited(goat)) {
      showToast('No actions can be recorded for sold or deceased animals.', 'error');
      return;
    }
    if (weight <= 0) {
      showToast('Please enter a valid weight', 'error');
      return;
    }
    const weighDate = date || todayStr;
    await runWithLoading(
      async () => {
        await addGoatWeightRecord(goat.id, weight, weighDate);
        const cleanTag = goat.tag_number.replace(/^#+/, '');
        await logActivity(
          `Weighed goat #${cleanTag}: ${weight} kg on ${weighDate}`,
          'Task',
          `New weight recorded: ${weight} kg`
        );
        showToast(`Weight recorded: ${weight} kg for #${cleanTag} (${weighDate})`, 'success');
        setEditingGoatWeightId(null);
      },
      'Updating Goat Weight...',
      `Recording ${weight} kg for #${goat.tag_number.replace(/^#+/, '')}`
    );
  };

  // -------------------------------------------------------------
  // 3. RECORD ACTIONS STATE & HANDLERS
  // -------------------------------------------------------------

  // 1. Report Sick & Observation (System automatically applies Observation state)
  const [sickTag, setSickTag] = useState('');
  const [sickCheckupDate, setSickCheckupDate] = useState(todayStr);
  const [sickCheckupType, setSickCheckupType] = useState<'Illness' | 'Routine' | 'Deworming' | 'Observation' | 'Pregnancy Check'>('Illness');
  const [sickSymptoms, setSickSymptoms] = useState<string[]>([]);
  const [sickCustomSymptoms, setSickCustomSymptoms] = useState('');
  const [sickDiagnosis, setSickDiagnosis] = useState('');
  const [sickTreatment, setSickTreatment] = useState('');

  const handleSubmitSickReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sickTag.trim()) {
      showToast('Select an animal tag', 'error');
      return;
    }
    const cleanSearch = sickTag.replace(/^#+/, '').trim().toUpperCase();
    const goat = goats.find(
      g =>
        (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanSearch ||
        (g.tag_number || '').trim().toUpperCase() === cleanSearch ||
        g.id.toLowerCase() === cleanSearch.toLowerCase()
    );
    const kid = !goat ? (kidGrowthRecords || []).find(
      k => (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase() === cleanSearch
    ) : null;

    if (!goat && !kid) {
      showToast(`Animal ${cleanSearch} not found in herd list or kids registry`, 'error');
      return;
    }

    if (
      isIdentifierSoldOrDead(cleanSearch, soldAndDeadGoatKeys) ||
      (goat && isGoatExited(goat)) ||
      (kid && isGoatStatusExited(kid.status))
    ) {
      showToast(`Cannot report sick: Animal #${cleanSearch} is Sold or Deceased.`, 'error');
      return;
    }

    await runWithLoading(
      async () => {
        const conditionStr = sickDiagnosis.trim() || sickCheckupType;
        const symptomsList = [...sickSymptoms, sickCustomSymptoms].filter(Boolean).join(', ');
        const cleanTag = goat ? goat.tag_number.replace(/^#+/, '').trim() : kid!.kid_tag.replace(/^#+/, '').trim();

        // System knows observation state naturally when staff reports an animal
        await addHealth({
          goat_id: cleanTag,
          condition: conditionStr,
          treatment: sickTreatment.trim() || 'Observed and recorded by staff',
          checkup_date: sickCheckupDate,
          checkup_type: sickCheckupType,
          status: 'Observation',
          notes: symptomsList ? `Symptoms: ${symptomsList}` : undefined,
          reported_by: staffName || 'Farm Staff',
          vet_name: '',
        });

        // Animal enters Observation naturally
        if (goat) {
          const nextStatus = goat.status === 'Quarantine' ? 'Quarantine' : 'Observation';
          await updateGoat(goat.id, {
            status: nextStatus,
          });
        }
        if (kid) {
          await updateKidGrowthRecord(kid.id, {
            notes: kid.notes ? `${kid.notes} • Under observation: ${conditionStr}` : `Under observation: ${conditionStr}`,
          });
        }

        try {
          await addFarmTask({
            title: `Veterinary Examination: #${cleanTag} (${kid ? 'Kid' : 'Goat'})`,
            category: 'health',
            tag: 'Health Check',
            goat_id: cleanTag,
            goat_name: goat?.name || kid?.kid_name,
            due_date: new Date().toISOString().split('T')[0],
            urgency: 'high',
            description: `Reported by ${staffName}. Condition: "${conditionStr}". Symptoms: ${symptomsList || 'Observed off-condition'}. Requires veterinary checkup.`,
            is_important: true,
            is_completed: false,
            assigned_to_role: 'Vet',
          });
        } catch {}

        await logActivity(
          `Reported sick goat: #${cleanTag} - ${conditionStr}`,
          'Health',
          conditionStr
        );

        showToast(`${kid ? 'Kid' : 'Goat'} #${cleanTag} reported and placed under observation.`, 'success');
        setSickTag('');
        setSickDiagnosis('');
        setSickTreatment('');
        setSickSymptoms([]);
        setSickCustomSymptoms('');
        setActiveRecordAction(null);
      },
      'Saving Report...',
      `Placing #${cleanSearch} under observation`
    );
  };

  // 2. Report Deceased Goat / Kid (Staff Reporting - Sighting & Tag Selection Only)
  const [deathTag, setDeathTag] = useState('');
  const [deathNotes, setDeathNotes] = useState('');
  const [deathError, setDeathError] = useState<string | null>(null);

  const selectedMortalityAnimal = useMemo(() => {
    if (!deathTag.trim()) return null;
    const cleanTag = deathTag.trim().toUpperCase().replace(/^#+/, '');
    const matchedGoat = goats.find(
      g =>
        (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag ||
        (g.tag_number || '').trim().toUpperCase() === cleanTag ||
        (g.name && g.name.trim().toUpperCase() === cleanTag) ||
        g.id === deathTag.trim()
    );
    if (matchedGoat) {
      return {
        isKid: false,
        id: matchedGoat.id,
        tag: matchedGoat.tag_number.replace(/^#+/, ''),
        tag_number: matchedGoat.tag_number,
        name: matchedGoat.name,
        breed: matchedGoat.breed,
        gender: matchedGoat.gender,
        group: matchedGoat.group || 'A',
        status: matchedGoat.status || 'Active',
        goat: matchedGoat,
      };
    }
    const matchedKid = kidGrowthRecords.find(
      k =>
        (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag ||
        (k.kid_tag || '').trim().toUpperCase() === cleanTag ||
        (k.kid_name && k.kid_name.trim().toUpperCase() === cleanTag) ||
        k.id === deathTag.trim()
    );
    if (matchedKid) {
      return {
        isKid: true,
        id: matchedKid.id,
        tag: matchedKid.kid_tag.replace(/^#+/, ''),
        tag_number: matchedKid.kid_tag,
        name: matchedKid.kid_name,
        breed: matchedKid.breed || 'Kid',
        gender: matchedKid.gender,
        group: 'Nursery',
        status: matchedKid.status || 'Nursing',
        kid: matchedKid,
      };
    }
    return null;
  }, [goats, kidGrowthRecords, deathTag]);

  const selectedMortalityGoat = selectedMortalityAnimal;

  const handleSelectMortalityGoat = (val: string) => {
    setDeathTag(val.replace(/^#+/, ''));
    setDeathError(null);
  };

  const handleSubmitDeathReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deathTag.trim()) {
      setDeathError('Please select or enter an animal tag.');
      return;
    }
    const cleanTag = deathTag.trim().toUpperCase().replace(/^#+/, '');
    const matchedAnimal = selectedMortalityAnimal || (() => {
      const g = goats.find(
        x => (x.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag || x.id === deathTag.trim()
      );
      if (g) return { isKid: false, id: g.id, tag: g.tag_number.replace(/^#+/, ''), tag_number: g.tag_number, name: g.name, breed: g.breed, gender: g.gender, group: g.group || 'A', status: g.status || 'Active', goat: g, kid: undefined };
      const k = kidGrowthRecords.find(
        x => (x.kid_tag || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag || x.id === deathTag.trim()
      );
      if (k) return { isKid: true, id: k.id, tag: k.kid_tag.replace(/^#+/, ''), tag_number: k.kid_tag, name: k.kid_name, breed: k.breed || 'Kid', gender: k.gender, group: 'Nursery', status: k.status || 'Nursing', kid: k, goat: undefined };
      return null;
    })();

    if (!matchedAnimal) {
      setDeathError(`Cannot find animal "${deathTag}" in herd or kids registry.`);
      return;
    }

    if (
      isGoatStatusExited(matchedAnimal.status) ||
      isIdentifierSoldOrDead(matchedAnimal.tag, soldAndDeadGoatKeys) ||
      isIdentifierSoldOrDead(matchedAnimal.id, soldAndDeadGoatKeys) ||
      (matchedAnimal.goat && isGoatExited(matchedAnimal.goat))
    ) {
      setDeathError(`Animal #${matchedAnimal.tag} is already recorded as Sold or Deceased.`);
      return;
    }

    setDeathError(null);
    try {
      await runWithLoading(
        async () => {
          const cleanTagDisplay = matchedAnimal.tag;

          if (matchedAnimal.isKid) {
            if (matchedAnimal.kid) {
              await updateKidGrowthRecord(matchedAnimal.kid.id, {
                notes: `${matchedAnimal.kid.notes ? matchedAnimal.kid.notes + ' • ' : ''}Deceased sighting reported by ${staffName || 'Farm Staff'} on ${todayStr}. Awaiting vet necropsy.`,
              });
            }
            const matchingGoat = goats.find(g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag);
            if (matchingGoat) {
              await updateGoat(matchingGoat.id, {
                status: 'Awaiting Vet',
                awaiting_vet_confirmation: true,
                death_reported_by: staffName || 'Farm Staff',
                death_reported_at: new Date().toISOString(),
                death_sighting_notes: deathNotes.trim() || `Deceased kid reported by ${staffName || 'Farm Staff'}. Awaiting veterinarian clinical necropsy & feedback.`,
              });
            }
          } else if (matchedAnimal.goat) {
            await updateGoat(matchedAnimal.goat.id, {
              status: 'Awaiting Vet',
              awaiting_vet_confirmation: true,
              death_reported_by: staffName || 'Farm Staff',
              death_reported_at: new Date().toISOString(),
              death_sighting_notes: deathNotes.trim() || `Deceased animal reported by ${staffName || 'Farm Staff'}. Awaiting veterinarian clinical necropsy & feedback.`,
            });
          }

          // Add task so it appears immediately on the Task Page
          try {
            await addFarmTask({
              title: `Post-Mortem Necropsy & Death Verification: ${cleanTagDisplay}${matchedAnimal.isKid ? ' (Kid)' : ''}`,
              category: 'medical',
              tag: 'Health Check',
              goat_id: cleanTagDisplay,
              goat_name: matchedAnimal.name,
              due_date: new Date().toISOString().split('T')[0],
              urgency: 'urgent',
              description: `Reported by ${staffName || 'Farm Staff'}. Sighting notes: "${deathNotes.trim() || 'Found deceased'}" - Requires veterinary feedback & clinical post-mortem examination.`,
              is_important: true,
              is_completed: false,
            });
          } catch (tErr) {
            console.warn('Could not add task for death report:', tErr);
          }

          try {
            await logActivity(
              `Reported deceased ${matchedAnimal.isKid ? 'kid' : 'goat'} #${cleanTagDisplay}`,
              'Mortality',
              `Reported by ${staffName || 'Farm Staff'} • Awaiting Veterinary Clinical Necropsy & Feedback`
            );
          } catch (lErr) {
            console.warn('Could not log activity for death report:', lErr);
          }

          showToast(
            `Deceased ${matchedAnimal.isKid ? 'kid' : 'goat'} #${cleanTagDisplay} reported. Veterinary officer notified.`,
            'success'
          );
          setDeathTag('');
          setDeathNotes('');
          setDeathError(null);
          setActiveRecordAction(null);
        },
        `Reporting deceased animal #${matchedAnimal.tag}...`,
        'Notifying veterinary officer for clinical examination'
      );
    } catch (err: any) {
      console.error('Error reporting deceased animal:', err);
      setDeathError(err?.message || 'Failed to submit death report.');
      showToast(err?.message || 'Failed to submit death report.', 'error');
    }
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
      showToast(`Doe ${flushDoeTag.replace(/^#+/, '')} not found`, 'error');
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

        showToast(`Doe flushing protocol saved for ${doe.tag_number.replace(/^#+/, '')}`, 'success');
        setFlushDoeTag('');
        setFlushNotes('');
        setActiveRecordAction(null);
      },
      'Saving Doe Flushing...',
      `Logging protocol for ${doe.tag_number.replace(/^#+/, '')}`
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
      showToast(`Buck ${buckTag.replace(/^#+/, '')} not found`, 'error');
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

        showToast(`Buck preparation protocol saved for ${buck.tag_number.replace(/^#+/, '')}`, 'success');
        setBuckTag('');
        setBuckNotes('');
        setActiveRecordAction(null);
      },
      'Saving Buck Prep...',
      `Logging protocol for ${buck.tag_number.replace(/^#+/, '')}`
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

  // Eligible does for mating: strictly from pre-breeding flushing, excluding already mated, pregnant, sold, or dead does
  const matingEligibleDoes = useMemo(() => {
    return goats
      .filter(g => {
        if (isGoatExited(g) || g.status === 'Pregnant' || g.status === 'Awaiting Vet' || g.awaiting_vet_confirmation) return false;
        if (g.gender !== 'Female') return false;
        return flushingDoeTags.has(g.tag_number.trim().toUpperCase());
      })
      .sort((a, b) => a.tag_number.localeCompare(b.tag_number));
  }, [goats, flushingDoeTags, soldAndDeadGoatKeys]);

  // Eligible bucks for mating: strictly from pre-breeding conditioning, excluding sold or dead bucks
  const matingEligibleBucks = useMemo(() => {
    return goats
      .filter(g => {
        if (isGoatExited(g) || g.status === 'Awaiting Vet' || g.awaiting_vet_confirmation) return false;
        if (g.gender !== 'Male') return false;
        return conditionedBuckTags.has(g.tag_number.trim().toUpperCase());
      })
      .sort((a, b) => a.tag_number.localeCompare(b.tag_number));
  }, [goats, conditionedBuckTags, soldAndDeadGoatKeys]);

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
    if (isGoatExited(doe) || isGoatExited(buck)) {
      showToast('Cannot record mating for Sold or Deceased animals.', 'error');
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
          dam_group: selectedMateDoeGroup || doe.group || undefined,
          sire_group: selectedMateBuckGroup || buck.group || undefined,
          notes: `Mating type: ${mateType}. Handled by ${staffName}. ${mateNotes}`.trim(),
        });

        await updateGoat(doe.id, {
          status: 'Pregnant',
        });

        showToast(`Mating recorded for Doe ${doe.tag_number.replace(/^#+/, '')}. Expected: ${projectedDueDate}`, 'success');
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
      showToast(`Dam ${birthDamTag.replace(/^#+/, '')} not found`, 'error');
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
            tag_number: kid1Tag.trim().replace(/^#+/, ''),
            name: `Kid of ${dam.tag_number.replace(/^#+/, '')}`,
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
          `Recorded birth for Dam ${dam.tag_number.replace(/^#+/, '')} (${bornAliveCount} alive)`,
          'Breeding',
          `Delivery: ${deliveryType}`
        );

        showToast(`Birth recorded for Dam ${dam.tag_number.replace(/^#+/, '')}`, 'success');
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

  const filteredWeightGoats = useMemo(() => {
    const q = goatWeightSearch.trim().toLowerCase();
    if (!q) return activeHerdGoats;
    return activeHerdGoats.filter(
      g =>
        g.tag_number.toLowerCase().includes(q) ||
        (g.name && g.name.toLowerCase().includes(q)) ||
        (g.breed && g.breed.toLowerCase().includes(q)) ||
        (g.group && g.group.toLowerCase().includes(q))
    );
  }, [activeHerdGoats, goatWeightSearch]);

  const handleSaveKidWeight = async (kid: KidGrowthRecord, weight: number, date?: string) => {
    if (weight <= 0) {
      showToast('Please enter a valid weight', 'error');
      return;
    }
    const weighDate = date || todayStr;
    await runWithLoading(
      async () => {
        const cleanTag = kid.kid_tag.trim().toUpperCase();
        let matchingGoat = goats.find(g => g.tag_number.trim().toUpperCase() === cleanTag);
        if (!matchingGoat) {
          await addGoat({
            tag_number: kid.kid_tag,
            name: kid.kid_name || `Kid ${kid.kid_tag.replace(/^#+/, '')}`,
            breed: kid.breed || 'Galla',
            gender: kid.gender,
            dob: kid.dob,
            weight_kg: weight,
            dam_tag: kid.dam_tag,
            sire_tag: kid.sire_tag,
            status: 'Active',
            group: 'Nursery',
          });
          matchingGoat = goats.find(g => g.tag_number.trim().toUpperCase() === cleanTag);
        }

        if (matchingGoat) {
          await addGoatWeightRecord(matchingGoat.id, weight, weighDate);
        }

        await updateKidGrowthRecord(kid.id, {
          thirty_day_weight_kg: weight,
        });

        await logActivity(
          `Weighed kid #${kid.kid_tag.replace(/^#+/, '')}: ${weight} kg on ${weighDate}`,
          'Task',
          `New weight: ${weight} kg`
        );

        showToast(`Weight recorded: ${weight} kg for #${kid.kid_tag.replace(/^#+/, '')} (${weighDate})`, 'success');
        setEditingKidWeightId(null);
      },
      'Updating Kid Weight...',
      `Recording ${weight} kg for #${kid.kid_tag.replace(/^#+/, '')}`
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
      const f = feeds.find(i => i.id === stockItemId || String(i.id).toLowerCase() === String(stockItemId).toLowerCase());
      return f ? { name: f.name, unit: f.unit, available: Number(f.quantity) || 0 } : null;
    }
    if (stockCategory === 'input') {
      const i = farmInputs.find(item => item.id === stockItemId || String(item.id).toLowerCase() === String(stockItemId).toLowerCase());
      return i ? { name: i.name, unit: i.unit, available: Number(i.quantity) || 0 } : null;
    }
    if (stockCategory === 'medication') {
      const m = medications.find(item => item.id === stockItemId || String(item.id).toLowerCase() === String(stockItemId).toLowerCase());
      return m ? { name: m.name, unit: m.unit || 'units', available: Number(m.quantity) || 0 } : null;
    }
    if (stockCategory === 'fodder') {
      const fd = fodder.find(item => item.id === stockItemId || String(item.id).toLowerCase() === String(stockItemId).toLowerCase());
      return fd ? { name: fd.name, unit: fd.unit || 'kg', available: Number(fd.quantity) || 0 } : null;
    }
    return null;
  }, [stockCategory, stockItemId, feeds, farmInputs, medications, fodder]);

  const handleSubmitStockUsage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockItemId || stockQuantity <= 0) {
      showToast('Specify an item and valid quantity', 'error');
      return;
    }

    const availableStock = selectedStockItemInfo?.available ?? 0;
    if (stockQuantity > availableStock) {
      showToast(
        `Cannot exceed available stock (${availableStock} ${selectedStockItemInfo?.unit || 'units'}). Requested: ${stockQuantity}`,
        'error'
      );
      return;
    }

    await runWithLoading(
      async () => {
        if (stockCategory === 'feed') {
          const item = feeds.find(f => f.id === stockItemId || String(f.id).toLowerCase() === String(stockItemId).toLowerCase());
          if (!item) return;
          const currentQty = Number(item.quantity) || 0;
          const newQty = Math.max(0, currentQty - stockQuantity);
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
          const item = farmInputs.find(i => i.id === stockItemId || String(i.id).toLowerCase() === String(stockItemId).toLowerCase());
          if (!item) return;
          const currentQty = Number(item.quantity) || 0;
          const newQty = Math.max(0, currentQty - stockQuantity);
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
          const item = medications.find(m => m.id === stockItemId || String(m.id).toLowerCase() === String(stockItemId).toLowerCase());
          if (!item) return;
          const currentQty = Number(item.quantity) || 0;
          const newQty = Math.max(0, currentQty - stockQuantity);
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
          const item = fodder.find(f => f.id === stockItemId || String(f.id).toLowerCase() === String(stockItemId).toLowerCase());
          if (!item) return;
          await consumeFodder(item.id, stockQuantity, stockPurpose);
          await addStockMovement({
            item_id: item.id,
            item_name: item.name,
            inventory_category: 'Fodder',
            movement_type: 'Issue',
            quantity: stockQuantity,
            unit: item.unit || 'kg',
            date: todayStr,
            handled_by: staffName,
            notes: stockPurpose || 'Fodder cut / feeding deduction',
          });
        }

        await logActivity(
          `Reported stock usage: ${stockQuantity} ${selectedStockItemInfo?.unit || 'units'} of ${selectedStockItemInfo?.name || 'stock item'}`,
          'General',
          `Purpose: ${stockPurpose || 'Daily operational usage'} (Handled by ${staffName})`,
          { name: staffName, role: 'Staff', actionType: 'reported' }
        );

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
            notes: machineDesc ? `${item.notes ? item.notes + ' | ' : ''}Fault reported by ${staffName}: ${machineDesc}` : item.notes,
          });
          await addFarmTask({
            title: `Repair: ${item.name}`,
            category: 'routine',
            due_date: todayStr,
            urgency: 'high',
            description: `Fault reported by ${staffName}: ${machineDesc || 'Equipment breakdown reported'}`,
            is_completed: false,
            created_by: staffName,
          });
        } else if (machineActionType === 'Service') {
          await updateMachinery(item.id, {
            status: 'Operational',
            last_service_date: todayStr,
            notes: machineDesc ? `${item.notes ? item.notes + ' | ' : ''}Service completed: ${machineDesc}` : item.notes,
          });
        } else if (machineActionType === 'Usage') {
          await updateMachinery(item.id, {
            notes: `${item.notes ? item.notes + ' | ' : ''}Usage: ${machineHours || 0} hrs run, ${machineFuelLiters || 0}L fuel${machineDesc ? ` (${machineDesc})` : ''}`,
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

  // -------------------------------------------------------------
  // 4. ALERTS DATA & NOTIFICATIONS (Persisted to localStorage)
  // -------------------------------------------------------------
  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('sgm_staff_checked_alerts');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const handleDismissAlert = (alertId: string) => {
    setDismissedAlerts(prev => {
      const updated = prev.includes(alertId) ? prev : [...prev, alertId];
      try {
        localStorage.setItem('sgm_staff_checked_alerts', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleMarkAllAlertsRead = () => {
    const allIds = alertsList.map(a => a.id);
    setDismissedAlerts(allIds);
    try {
      localStorage.setItem('sgm_staff_checked_alerts', JSON.stringify(allIds));
    } catch {}
  };

  const alertsList = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      desc: string;
      urgency: 'high' | 'normal';
      category: string;
      taskId?: string;
    }> = [];

    // 1. Overdue Farm Tasks for Staff Frontline
    overdueTasks.forEach(t => {
      list.push({
        id: `overdue-${t.id}-${t.due_date}`,
        title: `Overdue Task: ${t.title}`,
        desc: `Originally scheduled for ${t.due_date}. Immediate action needed.`,
        urgency: 'high',
        category: 'Overdue Task',
        taskId: t.id,
      });
    });

    // 2. Quarantine Activities - GROUPED AS ONE (prevents overpopulating notification centre)
    if (isQuarantineOverdue || (quarantineGoats.length > 0 && quarantineTasks.length > 0)) {
      list.push({
        id: `quarantine-group-alert-${todayStr}`,
        title: isQuarantineOverdue
          ? `Quarantine Alert: Overdue Isolation Routines`
          : `Quarantine Protocol: ${quarantineGoats.length} ${quarantineGoats.length === 1 ? 'Goat' : 'Goats'} in Ward`,
        desc: isQuarantineOverdue
          ? `Biosecurity feeding and isolation routines are overdue for the quarantine ward.`
          : `Daily isolation feeding and biosecurity sanitation required for quarantined animals.`,
        urgency: isQuarantineOverdue ? 'high' : 'normal',
        category: 'Quarantine',
      });
    }

    // 3. Feed Inventory Low Stock
    feeds.forEach(f => {
      if (f.quantity < 50) {
        list.push({
          id: `low-feed-${f.id}`,
          title: `Low Stock: ${f.name}`,
          desc: `Only ${f.quantity} ${f.unit} remaining in feed inventory.`,
          urgency: 'high',
          category: 'Inventory',
        });
      }
    });

    return list;
  }, [overdueTasks, feeds, isQuarantineOverdue, quarantineGoats, quarantineTasks, todayStr]);

  const activeAlerts = useMemo(() => {
    return alertsList.filter(a => !dismissedAlerts.includes(a.id));
  }, [alertsList, dismissedAlerts]);

  // Record action menu definition matching frontline staff operations (Sales reserved for Farm Owner)
  const RECORD_ACTION_MENU = [
    {
      id: 'sick' as const,
      label: 'Report Sick',
      icon: Stethoscope,
      circleClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-100 dark:border-teal-900/40',
    },
    {
      id: 'death' as const,
      label: 'Report Death',
      icon: Skull,
      circleClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/40',
    },
    {
      id: 'pre_breeding' as const,
      label: 'Doe Flushing & Buck Prep',
      icon: Sparkles,
      circleClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-100 dark:border-teal-900/40',
    },
    {
      id: 'mating' as const,
      label: 'Log Mating',
      icon: GitMerge,
      circleClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-100 dark:border-teal-900/40',
    },
    {
      id: 'birth' as const,
      label: 'Pregnancy & Kidding',
      icon: Baby,
      circleClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-100 dark:border-teal-900/40',
    },
    {
      id: 'weigh' as const,
      label: 'Log Weight',
      icon: Scale,
      circleClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-100 dark:border-teal-900/40',
    },
    {
      id: 'stock' as const,
      label: 'Inventory & Stock',
      icon: Package,
      circleClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-100 dark:border-teal-900/40',
    },
    {
      id: 'machinery' as const,
      label: 'Machinery & Tools',
      icon: Wrench,
      circleClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-100 dark:border-teal-900/40',
    },
    {
      id: 'expense' as const,
      label: 'Record Expense',
      icon: Receipt,
      circleClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-100 dark:border-teal-900/40',
    },
  ];

  // Dynamic page title reflecting the current active view/sub-page
  const getPageTitle = (): string => {
    if (activeTab === 'tasks') return 'Tasks';
    if (activeTab === 'goats') {
      if (selectedGoatProfile) return `#${selectedGoatProfile.tag_number.replace(/^#+/, '')}`;
      if (selectedKidProfile) return `#${selectedKidProfile.kid_tag.replace(/^#+/, '')}`;
      return 'Goats';
    }
    if (activeTab === 'record') {
      if (activeRecordAction === 'sick') return 'Report Sick';
      if (activeRecordAction === 'death') return 'Report Death';
      if (activeRecordAction === 'pre_breeding') return 'Pre-Breeding';
      if (activeRecordAction === 'mating') return 'Log Mating';
      if (activeRecordAction === 'birth') return 'Record Birth';
      if (activeRecordAction === 'weigh') return 'Log Weight';
      if (activeRecordAction === 'stock') return 'Use Stock';
      if (activeRecordAction === 'machinery') return 'Machinery & Tools';
      if (activeRecordAction === 'expense') return 'Record Expense';
      return 'Record';
    }
    if (activeTab === 'alerts') return 'Notifications';
    return 'Tasks';
  };

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-[#121413] text-stone-900 dark:text-stone-100 pb-24 sm:pb-28 md:pb-32 font-sans">
      <TopProgressBar isActive={!recordsLoaded || isRefreshing || loadingState.isLoading} />
      {/* Top Header & Sticky Animal Search Bar adopting the user's screenshot layout */}
      <FrontlineAnimalSearchPane
        role="Staff"
        title={getPageTitle()}
        notificationCount={activeAlerts.length}
        onNotificationClick={() => setActiveTab('alerts')}
        onHomeClick={() => {
          setActiveTab('tasks');
          setSelectedGoatProfile(null);
          setSelectedKidProfile(null);
          setActiveRecordAction(null);
          setSelectedSearchActionTag(null);
        }}
        onMenuClick={() => {
          setActiveTab('tasks');
          setSelectedGoatProfile(null);
          setSelectedKidProfile(null);
          setActiveRecordAction(null);
          setSelectedSearchActionTag(null);
        }}
        onNavigateToHealth={(animalTag) => {
          setSickTag(animalTag.replace(/^#+/, ''));
          setSelectedSearchActionTag(null);
          setActiveRecordAction('sick');
          setActiveTab('record');
        }}
        onNavigateToMortality={(animalTag) => {
          setDeathTag(animalTag.replace(/^#+/, ''));
          setSelectedSearchActionTag(null);
          setActiveRecordAction('death');
          setActiveTab('record');
        }}
        onNavigateToFlushing={(doeTag) => {
          setFlushDoeTag(doeTag);
          setSelectedSearchActionTag(doeTag);
          setPreBreedingTab('flushing');
          setActiveRecordAction('pre_breeding');
          setActiveTab('record');
        }}
        onNavigateToBuckPrep={(buckTag) => {
          setBuckTag(buckTag);
          setSelectedSearchActionTag(buckTag);
          setPreBreedingTab('buck_prep');
          setActiveRecordAction('pre_breeding');
          setActiveTab('record');
        }}
        onNavigateToMating={(animalTag) => {
          setSelectedSearchActionTag(animalTag);
          setActiveRecordAction('mating');
          setActiveTab('record');
        }}
        onRecordBirth={(doeTag) => {
          setBirthDamTag(doeTag);
          setSelectedSearchActionTag(doeTag);
          setActiveRecordAction('birth');
          setActiveTab('record');
        }}
      />

      {/* Main Content Area */}
      <main className="w-full px-3.5 sm:px-5 lg:px-6 py-5">
        <PullToRefresh onRefresh={handlePullRefresh}>
        {!recordsLoaded ? (
          <PageSkeleton />
        ) : (
        <>
        {/* Owner Daily Report Reminder Banner */}
        {hasOwnerReminder && (
          <div className="mb-4 p-3.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-2xl flex items-center justify-between gap-3 text-amber-900 dark:text-amber-200 shadow-2xs animate-in fade-in">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 font-bold">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-bold leading-tight">Daily Report Reminder from Farm Owner</h4>
                <p className="text-[11px] text-amber-800 dark:text-amber-300">Please complete today's operations and submit your evening daily report.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setHasOwnerReminder(false)}
              className="p-1 text-amber-700 hover:text-amber-900 dark:text-amber-400 dark:hover:text-amber-100 rounded-lg cursor-pointer"
              title="Dismiss reminder"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 1: TASKS (Daily Tasks Module - Clean & Simple) */}
        {/* ========================================================= */}
        {activeTab === 'tasks' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
                  <CheckSquare className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2 leading-none">
                    <span>Daily Farm Operations</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {totalPendingDisplayCount} pending
                    </span>
                  </h2>
                  <p className="text-xs text-stone-500 mt-1">Common morning & daily chores (marked present upon completion)</p>
                </div>
              </div>
            </div>

            {/* Overdue Tasks Alert Banner */}
            {totalOverdueDisplayCount > 0 && (
              <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl flex items-center justify-between gap-3 text-rose-800 dark:text-rose-200 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 font-bold">
                    <AlertCircle className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight">
                      {totalOverdueDisplayCount} Overdue Task{totalOverdueDisplayCount > 1 ? 's' : ''} Requiring Immediate Attention
                    </p>
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
                      Please prioritize completing these overdue tasks from earlier dates.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Task list */}
            {sortedPendingTasks.length === 0 ? (
              <div className="p-10 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">All Daily Tasks Completed!</p>
                <p className="text-xs text-stone-500 mt-1">All routine feeding, cleaning, kid care, and quarantine farm chores are done for today.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {sortedPendingTasks.map((task, idx) => {
                  const isOverdue = Boolean(task.due_date && task.due_date < todayStr);
                  return (
                    <div
                      key={task.id}
                      className={`p-4 bg-white dark:bg-stone-900 rounded-2xl border shadow-2xs flex items-center justify-between gap-3.5 transition-colors ${
                        isOverdue
                          ? 'border-rose-300 dark:border-rose-800/80 bg-rose-50/30 dark:bg-rose-950/20 hover:border-rose-400'
                          : 'border-stone-200 dark:border-stone-800 hover:border-stone-400 dark:hover:border-stone-600'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-850 text-stone-700 dark:text-stone-300 border border-stone-200/60 dark:border-stone-800">
                            {task.category}
                          </span>
                          {isOverdue ? (
                            <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800 flex items-center gap-1 font-mono">
                              <AlertCircle className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                              Overdue ({task.due_date})
                            </span>
                          ) : (
                            <span className="text-[11px] text-stone-500 dark:text-stone-400 flex items-center gap-1 font-mono">
                              <Clock className="w-3 h-3" />
                              {task.due_date === todayStr ? 'Today' : task.due_date}
                            </span>
                          )}
                          {task.urgency === 'urgent' && (
                            <span className="text-[10px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/50 px-1.5 py-0.5 rounded">
                              Urgent
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-bold text-stone-900 dark:text-stone-100 leading-snug">
                          {idx + 1}. {task.title}
                        </p>
                        {task.description && (
                          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">{task.description}</p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleTask(task)}
                        className={`px-4 py-2 rounded-xl text-white text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1.5 shrink-0 active:scale-95 ${
                          isOverdue ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[2.5]" />
                        <span>Mark Done</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Scheduled Tasks Section (Tasks scheduled by the owner for staff) */}
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100 dark:border-stone-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold text-sm">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-900 dark:text-white text-base">
                      Scheduled Tasks
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Tasks scheduled by farm owner for staff
                    </p>
                  </div>
                </div>

                <div className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300">
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {staffScheduledTasks.length}
                  </span>{' '}
                  upcoming {staffScheduledTasks.length === 1 ? 'task' : 'tasks'}
                </div>
              </div>

              {staffScheduledTasks.length === 0 ? (
                <div className="text-xs text-stone-500 dark:text-stone-400 py-3 italic">
                  No upcoming tasks scheduled by the owner.
                </div>
              ) : (
                <div className="space-y-2.5 pt-1">
                  {staffScheduledTasks.map((task, idx) => {
                    const daysRemaining = task.due_date ? getDaysDiff(task.due_date) : 0;
                    const countdownLabel = daysRemaining === 1 ? 'Tomorrow' : `In ${daysRemaining} days`;

                    return (
                      <div
                        key={task.id}
                        className="p-3.5 sm:p-4 rounded-xl bg-stone-50/80 dark:bg-stone-850/40 border border-stone-200/80 dark:border-stone-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200/60 dark:border-stone-700">
                              {task.category || 'Routine'}
                            </span>
                            <span className="text-[11px] font-bold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 rounded-md border border-sky-200 dark:border-sky-800 flex items-center gap-1 font-mono">
                              <Calendar className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                              Due: {task.due_date} ({countdownLabel})
                            </span>
                            {task.is_important && (
                              <span className="text-[10px] font-extrabold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800">
                                Important
                              </span>
                            )}
                            {task.goat_id && (
                              <span className="font-mono font-bold text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                                🏷️ #{task.goat_id.replace(/^#+/, '')}
                              </span>
                            )}
                          </div>

                          <p className="text-sm font-bold text-stone-900 dark:text-stone-100 leading-snug">
                            {idx + 1}. {task.title}
                          </p>
                          {task.description && (
                            <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">
                              {task.description}
                            </p>
                          )}
                          {task.created_by && (
                            <p className="text-[11px] text-stone-400 mt-1">
                              Scheduled by: {task.created_by}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleTask(task)}
                            className="px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-200 hover:text-black dark:hover:text-white text-xs font-semibold border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer flex items-center gap-1"
                            title="Complete task on scheduled date"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Mark Done</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: GOATS & KIDS DIRECTORY */}
        {/* ========================================================= */}
        {activeTab === 'goats' && (
          <div className="space-y-4">
            {/* Top Switcher: Adult Goats vs Kids */}
            <div className="flex items-center gap-2 border-b border-stone-200 dark:border-stone-800 pb-3">
              <button
                type="button"
                onClick={() => {
                  setGoatPageTab('goats');
                  setSelectedGoatProfile(null);
                  setSelectedKidProfile(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  goatPageTab === 'goats'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-stone-100 dark:bg-stone-850 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-800'
                }`}
              >
                Adult Goats ({activeHerdGoats.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setGoatPageTab('kids');
                  setSelectedGoatProfile(null);
                  setSelectedKidProfile(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  goatPageTab === 'kids'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-stone-100 dark:bg-stone-850 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-800'
                }`}
              >
                Kids ({availableKids.length})
              </button>
            </div>

            {/* ADULT GOATS SECTION */}
            {goatPageTab === 'goats' && (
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
                            {selectedGoatProfile.tag_number.replace(/^#+/, '')}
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

                    <div className="flex items-center gap-2 pt-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSickTag(selectedGoatProfile.tag_number.replace(/^#+/, ''));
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
                          setDeathTag(selectedGoatProfile.tag_number.replace(/^#+/, ''));
                          setActiveRecordAction('death');
                          setActiveTab('record');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Skull className="w-3.5 h-3.5" />
                        <span>Report Mortality</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setFullDetailGoat(selectedGoatProfile)}
                        className="px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 ml-auto border border-stone-200 dark:border-stone-700"
                      >
                        <span>View Full Dossier &amp; Graph</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Exact Inline Weigh-in Bar */}
                    <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded-xl flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <Scale className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">New Weigh-in:</span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <label className="text-xs text-stone-600 dark:text-stone-300 font-medium flex items-center gap-1.5">
                          Date:
                          <input
                            type="date"
                            value={newGoatWeightDate}
                            onChange={e => setNewGoatWeightDate(e.target.value)}
                            className="px-2 py-1 bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-mono text-stone-900 dark:text-stone-100"
                            required
                          />
                        </label>
                        <label className="text-xs text-stone-600 dark:text-stone-300 font-medium flex items-center gap-1.5">
                          Weight (kg):
                          <input
                            type="number"
                            step="0.1"
                            min="1"
                            placeholder="e.g. 28.5"
                            value={newGoatWeightVal || ''}
                            onChange={e => setNewGoatWeightVal(parseFloat(e.target.value) || 0)}
                            className="w-24 px-2 py-1 bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono text-stone-900 dark:text-stone-100"
                            required
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleSaveGoatWeight(selectedGoatProfile, newGoatWeightVal, newGoatWeightDate)}
                          className="px-3.5 py-1.5 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save &amp; Calculate</span>
                        </button>
                      </div>
                    </div>

                    {/* Weight Record Table (NO, DATE, WEIGHT (KG), CHANGE (KG), DAILY GAIN (G)) */}
                    <div className="space-y-2 pt-2">
                      <div className="text-xs font-bold text-[#0e382c] dark:text-emerald-400 tracking-wider flex items-center gap-1.5">
                        <span className="w-1 h-3.5 bg-[#0e382c] inline-block rounded-xs"></span>
                        <span>WEIGHT RECORD</span>
                      </div>
                      {(() => {
                        const weightLogs =
                          selectedGoatProfile.weight_logs && selectedGoatProfile.weight_logs.length > 0
                            ? selectedGoatProfile.weight_logs
                            : selectedGoatProfile.weight_kg
                            ? [{ id: 'b', date: selectedGoatProfile.created_at ? selectedGoatProfile.created_at.split('T')[0] : '2026-10-31', weight_kg: selectedGoatProfile.weight_kg }]
                            : [];
                        return (
                          <>
                            <div className="md:hidden space-y-2">
                              {weightLogs.map((log: any, idx: number) => (
                                <div key={log.id || idx} className="p-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] shadow-2xs space-y-1.5 text-xs">
                                  <div className="flex items-center justify-between">
                                    <span className="font-mono text-stone-500">#{idx + 1} · {log.date}</span>
                                    <span className="font-bold text-stone-900 dark:text-stone-100">{log.weight_kg} kg</span>
                                  </div>
                                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-stone-100 dark:border-stone-800">
                                    <span className="text-stone-600 dark:text-stone-300">
                                      Change: <strong>{log.change_kg !== undefined ? (log.change_kg >= 0 ? `+${log.change_kg} kg` : `${log.change_kg} kg`) : '—'}</strong>
                                    </span>
                                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                      {log.daily_gain_g !== undefined ? (log.daily_gain_g >= 0 ? `+${log.daily_gain_g} g/d` : `${log.daily_gain_g} g/d`) : '—'}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div className="hidden md:block overflow-x-auto max-h-72 overflow-y-auto border border-slate-300 dark:border-stone-700">
                              <table className="w-full text-xs border-collapse">
                                <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold text-[11px] uppercase tracking-wider">
                                  <tr>
                                    <th className="px-3 py-2 text-center w-12 border-r border-[#0B5643] text-white font-bold">NO</th>
                                    <th className="px-3 py-2 text-left w-36 border-r border-[#0B5643] text-white font-bold">DATE</th>
                                    <th className="px-3 py-2 text-left w-36 border-r border-[#0B5643] text-white font-bold">WEIGHT (KG)</th>
                                    <th className="px-3 py-2 text-left w-36 border-r border-[#0B5643] text-white font-bold">CHANGE (KG)</th>
                                    <th className="px-3 py-2 text-left text-white font-bold">DAILY GAIN (G)</th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-[#131F1A] divide-y divide-slate-200 dark:divide-stone-800">
                                  {weightLogs.map((log: any, idx: number) => (
                                    <tr key={log.id || idx} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}>
                                      <td className="px-3 py-2 text-center border-r border-slate-300 dark:border-stone-700 text-stone-600 dark:text-stone-300 font-medium">
                                        {idx + 1}
                                      </td>
                                      <td className="px-3 py-2 border-r border-slate-300 dark:border-stone-700 font-mono text-stone-800 dark:text-stone-200">
                                        {log.date}
                                      </td>
                                      <td className="px-3 py-2 border-r border-slate-300 dark:border-stone-700 font-bold text-stone-900 dark:text-stone-100">
                                        {log.weight_kg} kg
                                      </td>
                                      <td className="px-3 py-2 border-r border-slate-300 dark:border-stone-700 font-semibold text-stone-800 dark:text-stone-200">
                                        {log.change_kg !== undefined ? (log.change_kg >= 0 ? `+${log.change_kg} kg` : `${log.change_kg} kg`) : '—'}
                                      </td>
                                      <td className="px-3 py-2 font-semibold text-black dark:text-white">
                                        {log.daily_gain_g !== undefined ? (log.daily_gain_g >= 0 ? `+${log.daily_gain_g} g/d` : `${log.daily_gain_g} g/d`) : '—'}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </>
                        );
                      })()}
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
                          onClick={() => setFullDetailGoat(goat)}
                          className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 hover:border-stone-400 dark:hover:border-stone-600 shadow-2xs cursor-pointer transition-all flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-sm text-stone-900 dark:text-stone-100 font-mono">
                                {goat.tag_number.replace(/^#+/, '')}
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

            {/* KIDS SECTION */}
            {goatPageTab === 'kids' && (
              <div className="space-y-3">
                {selectedKidProfile ? (
                  <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 shadow-2xs space-y-4">
                    <button
                      type="button"
                      onClick={() => setSelectedKidProfile(null)}
                      className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Kids</span>
                    </button>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 dark:border-stone-800 pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100 font-mono">
                            {selectedKidProfile.kid_tag.replace(/^#+/, '')}
                          </h2>
                          <span className="text-xs font-bold text-stone-600 dark:text-stone-300">
                            Nursery
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 mt-0.5">
                          {selectedKidProfile.breed} · {selectedKidProfile.gender} · Born {selectedKidProfile.dob} ({formatGoatAge(selectedKidProfile.dob)})
                        </p>
                      </div>
                      <div className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 self-start">
                        Status: {selectedKidProfile.status || 'Nursing'}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                      <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60">
                        <span className="text-stone-400 block">Birth Weight</span>
                        <strong className="text-sm text-stone-800 dark:text-stone-200">
                          {selectedKidProfile.birth_weight_kg ? `${selectedKidProfile.birth_weight_kg} kg` : '—'}
                        </strong>
                      </div>
                      <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60">
                        <span className="text-stone-400 block">Current Wt</span>
                        <strong className="text-sm text-stone-800 dark:text-stone-200">
                          {selectedKidProfile.thirty_day_weight_kg || selectedKidProfile.weaning_weight_kg || selectedKidProfile.birth_weight_kg
                            ? `${selectedKidProfile.thirty_day_weight_kg || selectedKidProfile.weaning_weight_kg || selectedKidProfile.birth_weight_kg} kg`
                            : '—'}
                        </strong>
                      </div>
                      <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60">
                        <span className="text-stone-400 block">Dam Tag</span>
                        <strong className="text-sm text-stone-800 dark:text-stone-200">
                          {selectedKidProfile.dam_tag ? selectedKidProfile.dam_tag.replace(/^#+/, '') : '—'}
                        </strong>
                      </div>
                      <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60">
                        <span className="text-stone-400 block">Sire Tag</span>
                        <strong className="text-sm text-stone-800 dark:text-stone-200">
                          {selectedKidProfile.sire_tag ? selectedKidProfile.sire_tag.replace(/^#+/, '') : '—'}
                        </strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSickTag(selectedKidProfile.kid_tag.replace(/^#+/, ''));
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
                          setDeathTag(selectedKidProfile.kid_tag.replace(/^#+/, ''));
                          setActiveRecordAction('death');
                          setActiveTab('record');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <Skull className="w-3.5 h-3.5" />
                        <span>Report Mortality</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setWeightSectionTab('kids');
                          setActiveRecordAction('weigh');
                          setActiveTab('record');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 border border-stone-200 dark:border-stone-700"
                      >
                        <Scale className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Log Weight</span>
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
                          placeholder="Search kid tag, name, breed..."
                          value={kidRegistrySearch}
                          onChange={e => setKidRegistrySearch(e.target.value)}
                          className="w-full pl-9 pr-3 py-2 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs font-medium"
                        />
                      </div>

                      <div className="flex items-center gap-1.5">
                        {(['All', 'Female', 'Male'] as const).map(g => (
                          <button
                            key={g}
                            type="button"
                            onClick={() => setKidGenderTabFilter(g)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                              kidGenderTabFilter === g
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-800'
                            }`}
                          >
                            {g}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredKids.length === 0 ? (
                      <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
                        <p className="text-sm font-bold text-stone-600 dark:text-stone-400">No Kids Found</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {filteredKids.map(kid => {
                          const currentWeight = kid.thirty_day_weight_kg || kid.weaning_weight_kg || kid.birth_weight_kg;
                          return (
                            <div
                              key={kid.id}
                              onClick={() => {
                                const cleanTag = kid.kid_tag.replace(/^#+/, '').trim().toUpperCase();
                                const matched = goats.find(g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag);
                                const goatRec: GoatRecord = matched || {
                                  id: kid.id,
                                  tag_number: kid.kid_tag,
                                  name: kid.kid_name || '',
                                  breed: kid.breed || '',
                                  gender: (kid.gender as any) || '',
                                  dob: kid.dob,
                                  weight_kg: kid.thirty_day_weight_kg || kid.weaning_weight_kg || kid.birth_weight_kg || undefined,
                                  dam_tag: kid.dam_tag,
                                  sire_tag: kid.sire_tag,
                                  status: 'Active',
                                  group: 'Nursery',
                                  created_at: kid.created_at || kid.dob,
                                };
                                setFullDetailGoat(goatRec);
                              }}
                              className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 hover:border-stone-400 dark:hover:border-stone-600 shadow-2xs cursor-pointer transition-all flex items-center justify-between gap-3"
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-sm text-stone-900 dark:text-stone-100 font-mono">
                                    {kid.kid_tag.replace(/^#+/, '')}
                                  </span>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                                    Nursery
                                  </span>
                                </div>
                                <p className="text-xs text-stone-500 mt-0.5">
                                  {kid.breed} · {kid.gender} {currentWeight ? `· ${currentWeight}kg` : ''} · {formatGoatAge(kid.dob)}
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                  {kid.status || 'Nursing'}
                                </span>
                                <ChevronRight className="w-4 h-4 text-stone-400" />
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
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: RECORD OPERATIONS (VERTICAL PAGE NAVIGATION MODEL) */}
        {/* ========================================================= */}
        {activeTab === 'record' && (
          <div>
            {/* If NO action selected: show the dynamic hero banner and circular quick actions */}
            {activeRecordAction === null ? (
              <div className="space-y-6 animate-in fade-in duration-200">
                <FrontlineHeroBanner
                  farmName={farmName || 'Lula Farm'}
                  userName={staffName}
                  roleBadgeText="Farm Staff"
                  theme="emerald"
                />

                <div className="bg-white dark:bg-stone-900 rounded-3xl p-5 sm:p-7 md:p-8 shadow-xs border border-stone-200/80 dark:border-stone-800">
                  <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 mb-6">
                    Quick Actions
                  </h2>

                  <div className="grid grid-cols-4 gap-x-2 sm:gap-x-4 md:gap-x-6 gap-y-7 sm:gap-y-9">
                    {RECORD_ACTION_MENU.map(action => {
                      const Icon = action.icon;
                      return (
                        <button
                          key={action.id}
                          type="button"
                          onClick={() => {
                            setSelectedSearchActionTag(null);
                            setActiveRecordAction(action.id);
                          }}
                          className="flex flex-col items-center text-center group cursor-pointer focus:outline-none transition-transform hover:scale-105 active:scale-95"
                        >
                          <div
                            className={`w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center mb-2.5 transition-all shadow-2xs group-hover:shadow-sm ${action.circleClass}`}
                          >
                            <Icon className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8" />
                          </div>
                          <span className="text-[11px] sm:text-xs md:text-sm font-semibold text-stone-800 dark:text-stone-200 leading-tight max-w-[100px] sm:max-w-[130px] line-clamp-2">
                            {action.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              /* When an action IS selected: render the form AS A DEDICATED FULL PAGE (No buttons at bottom) */
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-5 sm:p-6 shadow-2xs space-y-4">
                {/* Back button header */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveRecordAction(null);
                    setSelectedSearchActionTag(null);
                  }}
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
                          Animal Tag *
                        </label>
                        <select
                          id="select-sick-goat-tag"
                          required
                          value={sickTag}
                          onChange={e => setSickTag(e.target.value.replace(/^#+/, ''))}
                          className="w-full px-3 py-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm font-semibold text-stone-900 dark:text-stone-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value="">-- Select Sick Animal Tag --</option>
                          <optgroup label="Adult Herd">
                            {activeHerdGoats.map(g => {
                              const cleanTag = g.tag_number.replace(/^#+/, '');
                              return (
                                <option key={g.id} value={cleanTag}>
                                  {cleanTag} — {g.name ? `${g.name} · ` : ''}{g.breed || 'Goat'} ({g.status || 'Active'})
                                </option>
                              );
                            })}
                          </optgroup>
                          <optgroup label="Kids (Nursery)">
                            {availableKids.map(k => {
                              const cleanTag = k.kid_tag.replace(/^#+/, '');
                              return (
                                <option key={k.id} value={cleanTag}>
                                  {cleanTag} — {k.kid_name ? `${k.kid_name} · ` : ''}{k.breed || 'Kid'} ({k.gender})
                                </option>
                              );
                            })}
                          </optgroup>
                        </select>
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
                            Report Deceased Goat
                          </h3>
                          <p className="text-xs text-stone-500">
                            Select goat to notify veterinarian for clinical cause of death and autopsy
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

                    {/* Animal Identification */}
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Select Deceased Animal *
                      </label>
                      <div className="space-y-2">
                        <div>
                          <select
                            value={selectedMortalityGoat ? selectedMortalityGoat.tag : ''}
                            onChange={e => {
                              if (e.target.value) handleSelectMortalityGoat(e.target.value);
                            }}
                            className="w-full px-3 py-2.5 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500 font-mono text-xs"
                          >
                            <option value="">-- Choose active animal from herd or nursery --</option>
                            <optgroup label="Adult Herd">
                              {goats
                                .filter(g => !isGoatExited(g) && g.status !== 'Awaiting Vet' && !g.awaiting_vet_confirmation)
                                .map(g => {
                                  const cleanTag = g.tag_number.replace(/^#+/, '');
                                  return (
                                    <option key={g.id} value={cleanTag}>
                                      {cleanTag} - {g.name || g.breed} ({g.gender}) · Group {g.group || 'A'}
                                    </option>
                                  );
                                })}
                            </optgroup>
                            <optgroup label="Kids (Nursery)">
                              {availableKids.map(k => {
                                const cleanTag = k.kid_tag.replace(/^#+/, '');
                                return (
                                  <option key={k.id} value={cleanTag}>
                                    {cleanTag} - {k.kid_name || k.breed} ({k.gender}) · Nursery
                                  </option>
                                );
                              })}
                            </optgroup>
                          </select>
                        </div>

                        <div>
                          <span className="text-[11px] text-stone-500 dark:text-stone-400 block mb-1">
                            Or enter tag number manually:
                          </span>
                          <input
                            type="text"
                            required
                            placeholder="e.g. LF-2024-099 or Kid tag"
                            value={deathTag}
                            onChange={e => handleSelectMortalityGoat(e.target.value.replace(/^#+/, '').toUpperCase())}
                            className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white font-mono text-xs focus:ring-2 focus:ring-rose-500 font-semibold"
                          />
                        </div>

                        {selectedMortalityGoat && (
                          <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-900 dark:text-rose-200 flex items-center justify-between">
                            <div>
                              <span className="font-bold text-sm font-mono block">
                                {selectedMortalityGoat.tag}
                              </span>
                              <span className="text-stone-600 dark:text-stone-400 text-xs">
                                {selectedMortalityGoat.breed} · {selectedMortalityGoat.gender} · {selectedMortalityGoat.isKid ? 'Nursery Kid' : `Group ${selectedMortalityGoat.group || 'A'}`}
                              </span>
                            </div>
                            <span className="text-[11px] font-mono bg-rose-100 dark:bg-rose-900/60 px-2.5 py-1 rounded-md text-rose-800 dark:text-rose-300 font-bold">
                              {selectedMortalityGoat.status || 'Active'}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Sighting Notes (Optional) */}
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Sighting Notes / Location (Optional)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="e.g. Found in Pen B at morning feeding. No visible wounds."
                        value={deathNotes}
                        onChange={e => setDeathNotes(e.target.value)}
                        className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500 text-xs"
                      />
                    </div>

                    <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300">
                      <strong>Note:</strong> As farm staff, you only need to select the animal. The veterinary officer will conduct the clinical examination, determine the official cause of death, and record autopsy findings.
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Report Death to Veterinarian
                    </button>
                  </form>
                )}

                {/* 3. DOE FLUSHING & BUCK PREP (PRE-BREEDING SUBPAGE) */}
                {activeRecordAction === 'pre_breeding' && (
                  <div className="-mx-5 -my-5 sm:-mx-6 sm:-my-6">
                    <BreedingEstimatorView initialTab="pre_breeding" initialGoatTag={selectedSearchActionTag || undefined} />
                  </div>
                )}

                {/* 4. MATING & BREEDING SUBPAGE */}
                {activeRecordAction === 'mating' && (
                  <div className="-mx-5 -my-5 sm:-mx-6 sm:-my-6">
                    <BreedingEstimatorView initialTab="mating_breeding" initialGoatTag={selectedSearchActionTag || undefined} />
                  </div>
                )}

                {/* 5. PREGNANCY & KIDDING SUBPAGE */}
                {activeRecordAction === 'birth' && (
                  <div className="-mx-5 -my-5 sm:-mx-6 sm:-my-6">
                    <BreedingEstimatorView initialTab="pregnancy_kidding" initialGoatTag={selectedSearchActionTag || undefined} />
                  </div>
                )}

                {/* 6. LOG WEIGHT (GOATS & KIDS) */}
                {activeRecordAction === 'weigh' && (
                  <div className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Scale className="w-5 h-5 text-emerald-600" />
                        <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                          Log Weight
                        </h3>
                      </div>
                    </div>

                    {/* Goats / Kids Subtabs */}
                    <div className="flex items-center gap-2 border-b border-stone-200 dark:border-stone-800 pb-3">
                      <button
                        type="button"
                        onClick={() => setWeightSectionTab('goats')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                          weightSectionTab === 'goats'
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                        }`}
                      >
                        Adult Goats ({activeHerdGoats.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setWeightSectionTab('kids')}
                        className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                          weightSectionTab === 'kids'
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200'
                        }`}
                      >
                        Kids ({nurseryKids.length})
                      </button>
                    </div>

                    {/* ADULT GOATS WEIGHT LOGGING */}
                    {weightSectionTab === 'goats' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <input
                            type="text"
                            placeholder="Search adult goat tag, name, breed..."
                            value={goatWeightSearch}
                            onChange={e => setGoatWeightSearch(e.target.value)}
                            className="px-3 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-xl text-xs max-w-xs w-full"
                          />
                        </div>

                        {filteredWeightGoats.length === 0 ? (
                          <div className="p-8 text-center bg-stone-50 dark:bg-stone-800/40 rounded-xl">
                            <p className="font-bold text-stone-600 dark:text-stone-400 text-sm">No Goats Found</p>
                          </div>
                        ) : (
                          <>
                            <div className="md:hidden space-y-2.5">
                              {filteredWeightGoats.map(goat => {
                                const isEditing = editingGoatWeightId === goat.id;
                                return (
                                  <div key={goat.id} className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] shadow-2xs space-y-2.5 text-xs">
                                    <div className="flex items-start justify-between gap-2">
                                      <div>
                                        <div className="font-bold text-sm font-mono text-stone-900 dark:text-stone-100">
                                          #{goat.tag_number.replace(/^#+/, '')}
                                        </div>
                                        <div className="text-[11px] text-stone-500 mt-0.5">
                                          {goat.breed || '—'} · {goat.gender} · Group {goat.group || 'A'}
                                        </div>
                                      </div>
                                      <span className="font-bold text-sm text-emerald-700 dark:text-emerald-400">
                                        {goat.weight_kg ? `${goat.weight_kg} kg` : '—'}
                                      </span>
                                    </div>
                                    {isEditing ? (
                                      <div className="flex flex-col gap-2 p-2.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-300 dark:border-emerald-700">
                                        <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                                          <Scale className="w-3.5 h-3.5" />
                                          <span>New Weigh-in:</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                          <input
                                            type="date"
                                            value={newGoatWeightDate}
                                            onChange={e => setNewGoatWeightDate(e.target.value)}
                                            className="px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-mono"
                                            required
                                          />
                                          <input
                                            type="number"
                                            step="0.1"
                                            placeholder="Weight (kg)"
                                            value={newGoatWeightVal || ''}
                                            onChange={e => setNewGoatWeightVal(parseFloat(e.target.value) || 0)}
                                            className="px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono"
                                            required
                                          />
                                        </div>
                                        <div className="flex items-center justify-end gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setEditingGoatWeightId(null)}
                                            className="px-2.5 py-1 text-stone-500 hover:text-stone-700 text-xs font-semibold cursor-pointer"
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleSaveGoatWeight(goat, newGoatWeightVal, newGoatWeightDate)}
                                            className="px-3 py-1 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                          >
                                            <Check className="w-3.5 h-3.5" />
                                            <span>Save &amp; Calculate</span>
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex justify-end pt-1 border-t border-stone-100 dark:border-stone-800">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingGoatWeightId(goat.id);
                                            setNewGoatWeightVal(0);
                                            setNewGoatWeightDate(todayStr);
                                          }}
                                          className="px-3 py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-emerald-600 hover:text-white text-stone-700 dark:text-stone-300 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                                        >
                                          <Scale className="w-3.5 h-3.5" />
                                          <span>Log Weight</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                            <div className="hidden md:block overflow-x-auto max-h-[calc(100vh-260px)] overflow-y-auto rounded-xl border border-stone-200 dark:border-stone-800">
                              <table className="w-full text-left text-xs">
                                <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold">
                                  <tr className="border-b border-[#0B5643]">
                                    <th className="py-2 px-3 text-white font-bold">Tag</th>
                                    <th className="py-2 px-3 text-white font-bold">Breed</th>
                                    <th className="py-2 px-3 text-white font-bold">Gender</th>
                                    <th className="py-2 px-3 text-white font-bold">Group</th>
                                    <th className="py-2 px-3 text-white font-bold">Current Wt</th>
                                    <th className="py-2 px-3 text-right text-white font-bold">Action</th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800/60">
                                  {filteredWeightGoats.map((goat, idx) => {
                                    const isEditing = editingGoatWeightId === goat.id;
                                    return (
                                      <tr key={goat.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}>
                                        <td className="py-2.5 px-3 font-bold text-stone-900 dark:text-stone-100 font-mono">
                                          {goat.tag_number.replace(/^#+/, '')}
                                        </td>
                                        <td className="py-2.5 px-3 text-stone-500">
                                          {goat.breed || '—'}
                                        </td>
                                        <td className="py-2.5 px-3">{goat.gender}</td>
                                        <td className="py-2.5 px-3">Group {goat.group || 'A'}</td>
                                        <td className="py-2.5 px-3 font-bold text-black dark:text-white">
                                          {goat.weight_kg ? `${goat.weight_kg} kg` : '—'}
                                        </td>
                                        <td className="py-2.5 px-3 text-right">
                                          {isEditing ? (
                                            <div className="flex flex-col gap-2 p-2 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-300 dark:border-emerald-700 text-left">
                                              <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                                                <Scale className="w-3.5 h-3.5" />
                                                <span>New Weigh-in:</span>
                                              </div>
                                              <div className="flex items-center gap-2 flex-wrap">
                                                <label className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                                  Date:
                                                  <input
                                                    type="date"
                                                    value={newGoatWeightDate}
                                                    onChange={e => setNewGoatWeightDate(e.target.value)}
                                                    className="ml-1 px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-mono"
                                                    required
                                                  />
                                                </label>
                                                <label className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                                  Weight (kg):
                                                  <input
                                                    type="number"
                                                    step="0.1"
                                                    placeholder="e.g. 28.5"
                                                    value={newGoatWeightVal || ''}
                                                    onChange={e => setNewGoatWeightVal(parseFloat(e.target.value) || 0)}
                                                    className="ml-1 w-20 px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono"
                                                    required
                                                    autoFocus
                                                  />
                                                </label>
                                                <button
                                                  type="button"
                                                  onClick={() => handleSaveGoatWeight(goat, newGoatWeightVal, newGoatWeightDate)}
                                                  className="px-2.5 py-1 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                                                >
                                                  <Check className="w-3.5 h-3.5" />
                                                  <span>Save &amp; Calculate</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setEditingGoatWeightId(null)}
                                                  className="p-1 text-stone-400 hover:text-stone-600 cursor-pointer"
                                                >
                                                  <X className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingGoatWeightId(goat.id);
                                                setNewGoatWeightVal(0);
                                                setNewGoatWeightDate(todayStr);
                                              }}
                                              className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-black dark:text-white rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                                            >
                                              <Scale className="w-3.5 h-3.5" />
                                              <span>Log Weight</span>
                                            </button>
                                          )}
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
                    )}

                    {/* KIDS WEIGHT LOGGING */}
                    {weightSectionTab === 'kids' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                          <input
                            type="text"
                            placeholder="Search kid tag, dam..."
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

                        {nurseryKids.length === 0 ? (
                          <div className="p-8 text-center bg-stone-50 dark:bg-stone-800/40 rounded-xl">
                            <p className="font-bold text-stone-600 dark:text-stone-400 text-sm">No Kids in Registry</p>
                          </div>
                        ) : (
                          <>
                            <div className="md:hidden space-y-2.5">
                              {nurseryKids.map(kid => {
                                const isEditing = editingKidWeightId === kid.id;
                                const matchingGoat = goats.find(g => g.tag_number.trim().toUpperCase() === kid.kid_tag.trim().toUpperCase());
                                const currentWeight = matchingGoat?.weight_kg || kid.thirty_day_weight_kg || kid.birth_weight_kg || 0;
                                return (
                                  <div key={kid.id} className="p-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] shadow-2xs space-y-2.5 text-xs">
                                    <div className="flex items-start justify-between gap-2">
                                      <div>
                                        <div className="font-bold text-sm font-mono text-stone-900 dark:text-stone-100">
                                          #{kid.kid_tag.replace(/^#+/, '')}
                                        </div>
                                        <div className="text-[11px] text-stone-500 mt-0.5">
                                          Dam: {kid.dam_tag ? kid.dam_tag.replace(/^#+/, '') : '—'} · {kid.gender || '—'} · Birth: {kid.birth_weight_kg ? `${kid.birth_weight_kg} kg` : '—'}
                                        </div>
                                      </div>
                                      <span className="font-bold text-sm text-emerald-700 dark:text-emerald-400">
                                        {currentWeight > 0 ? `${currentWeight} kg` : '—'}
                                      </span>
                                    </div>
                                    {isEditing ? (
                                      <div className="flex flex-col gap-2 p-2.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-300 dark:border-emerald-700">
                                        <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                                          <Scale className="w-3.5 h-3.5" />
                                          <span>New Weigh-in:</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2">
                                          <input
                                            type="date"
                                            value={newKidWeightDate}
                                            onChange={e => setNewKidWeightDate(e.target.value)}
                                            className="px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-mono"
                                            required
                                          />
                                          <input
                                            type="number"
                                            step="0.1"
                                            placeholder="Weight (kg)"
                                            value={newKidWeightVal || ''}
                                            onChange={e => setNewKidWeightVal(parseFloat(e.target.value) || 0)}
                                            className="px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono"
                                            required
                                          />
                                        </div>
                                        <div className="flex items-center justify-end gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setEditingKidWeightId(null)}
                                            className="px-2.5 py-1 text-stone-500 hover:text-stone-700 text-xs font-semibold cursor-pointer"
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleSaveKidWeight(kid, newKidWeightVal, newKidWeightDate)}
                                            className="px-3 py-1 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                          >
                                            <Check className="w-3.5 h-3.5" />
                                            <span>Save &amp; Calculate</span>
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <div className="flex justify-end pt-1 border-t border-stone-100 dark:border-stone-800">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingKidWeightId(kid.id);
                                            setNewKidWeightVal(0);
                                            setNewKidWeightDate(todayStr);
                                          }}
                                          className="px-3 py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-black dark:text-white rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                                        >
                                          <Scale className="w-3.5 h-3.5" />
                                          <span>Log Weight</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                            <div className="hidden md:block overflow-x-auto max-h-[calc(100vh-260px)] overflow-y-auto rounded-xl border border-stone-200 dark:border-stone-800">
                              <table className="w-full text-left text-xs">
                                <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white font-bold">
                                  <tr className="border-b border-[#0B5643]">
                                    <th className="py-2 px-3 text-white font-bold">Tag</th>
                                    <th className="py-2 px-3 text-white font-bold">Dam</th>
                                    <th className="py-2 px-3 text-white font-bold">Gender</th>
                                    <th className="py-2 px-3 text-white font-bold">Birth Wt</th>
                                    <th className="py-2 px-3 text-white font-bold">Current Wt</th>
                                    <th className="py-2 px-3 text-right text-white font-bold">Action</th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800/60">
                                  {nurseryKids.map((kid, idx) => {
                                    const isEditing = editingKidWeightId === kid.id;
                                    const matchingGoat = goats.find(g => g.tag_number.trim().toUpperCase() === kid.kid_tag.trim().toUpperCase());
                                    const currentWeight = matchingGoat?.weight_kg || kid.thirty_day_weight_kg || kid.birth_weight_kg || 0;
                                    return (
                                      <tr key={kid.id} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}>
                                        <td className="py-2.5 px-3 font-bold text-stone-900 dark:text-stone-100 font-mono">
                                          {kid.kid_tag.replace(/^#+/, '')}
                                        </td>
                                        <td className="py-2.5 px-3 text-stone-500">
                                          {kid.dam_tag ? kid.dam_tag.replace(/^#+/, '') : '—'}
                                        </td>
                                        <td className="py-2.5 px-3">{kid.gender || '—'}</td>
                                        <td className="py-2.5 px-3">{kid.birth_weight_kg ? `${kid.birth_weight_kg} kg` : '—'}</td>
                                        <td className="py-2.5 px-3 font-bold text-black dark:text-white">
                                          {currentWeight > 0 ? `${currentWeight} kg` : '—'}
                                        </td>
                                        <td className="py-2.5 px-3 text-right">
                                          {isEditing ? (
                                            <div className="flex flex-col gap-2 p-2 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-300 dark:border-emerald-700 text-left">
                                              <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                                                <Scale className="w-3.5 h-3.5" />
                                                <span>New Weigh-in:</span>
                                              </div>
                                              <div className="flex items-center gap-2 flex-wrap">
                                                <label className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                                  Date:
                                                  <input
                                                    type="date"
                                                    value={newKidWeightDate}
                                                    onChange={e => setNewKidWeightDate(e.target.value)}
                                                    className="ml-1 px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-mono"
                                                    required
                                                  />
                                                </label>
                                                <label className="text-[11px] text-stone-600 dark:text-stone-300 font-medium">
                                                  Weight (kg):
                                                  <input
                                                    type="number"
                                                    step="0.1"
                                                    placeholder="e.g. 5.5"
                                                    value={newKidWeightVal || ''}
                                                    onChange={e => setNewKidWeightVal(parseFloat(e.target.value) || 0)}
                                                    className="ml-1 w-20 px-2 py-1 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono"
                                                    required
                                                    autoFocus
                                                  />
                                                </label>
                                                <button
                                                  type="button"
                                                  onClick={() => handleSaveKidWeight(kid, newKidWeightVal, newKidWeightDate)}
                                                  className="px-2.5 py-1 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                                                >
                                                  <Check className="w-3.5 h-3.5" />
                                                  <span>Save &amp; Calculate</span>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setEditingKidWeightId(null)}
                                                  className="p-1 text-stone-400 hover:text-stone-600 cursor-pointer"
                                                >
                                                  <X className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setEditingKidWeightId(kid.id);
                                                setNewKidWeightVal(0);
                                                setNewKidWeightDate(todayStr);
                                              }}
                                              className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 hover:bg-emerald-600 hover:text-white text-stone-700 dark:text-stone-300 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                                            >
                                              <Scale className="w-3.5 h-3.5" />
                                              <span>Log Weight</span>
                                            </button>
                                          )}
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
                    )}
                  </div>
                )}

                {/* 7. INVENTORY & STOCK (USE OR ADD/RESTOCK) */}
                {activeRecordAction === 'stock' && (
                  <div className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center gap-2">
                      <Package className="w-5 h-5 text-emerald-600" />
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Use Stock (Issue)
                      </h3>
                    </div>

                    <form onSubmit={handleSubmitStockUsage} className="space-y-4">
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
                          <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
                              Quantity to Deduct *
                            </label>
                            {selectedStockItemInfo && (
                              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                Available: {selectedStockItemInfo.available} {selectedStockItemInfo.unit}
                              </span>
                            )}
                          </div>
                          <input
                            type="number"
                            step="any"
                            min="0.1"
                            max={selectedStockItemInfo?.available ?? undefined}
                            required
                            value={stockQuantity}
                            onChange={e => setStockQuantity(parseFloat(e.target.value) || 0)}
                            className={`w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border rounded-xl text-xs font-bold ${
                              selectedStockItemInfo && stockQuantity > selectedStockItemInfo.available
                                ? 'border-rose-500 text-rose-700 dark:text-rose-400 bg-rose-50/40 dark:bg-rose-950/20'
                                : 'border-stone-300 dark:border-stone-700'
                            }`}
                          />
                          {selectedStockItemInfo && stockQuantity > selectedStockItemInfo.available && (
                            <p className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-1">
                              Cannot exceed available stock ({selectedStockItemInfo.available} {selectedStockItemInfo.unit})
                            </p>
                          )}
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
                        disabled={
                          !stockItemId ||
                          stockQuantity <= 0 ||
                          (selectedStockItemInfo !== null && stockQuantity > selectedStockItemInfo.available)
                        }
                        className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                      >
                        Deduct Stock
                      </button>
                    </form>
                  </div>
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
                  onClick={handleMarkAllAlertsRead}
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
                <p className="text-xs text-stone-500 mt-0.5">Checked alerts remain saved even after page refresh.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {activeAlerts.map(alert => (
                  <div
                    key={alert.id}
                    className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        alert.category === 'Overdue Task'
                          ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400'
                          : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                      }`}>
                        {alert.category}
                      </span>
                      <p className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate mt-1">
                        {alert.title}
                      </p>
                      <p className="text-xs text-stone-500 mt-0.5">{alert.desc}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {alert.taskId && (
                        <button
                          type="button"
                          onClick={() => {
                            handleDismissAlert(alert.id);
                            setActiveTab('tasks');
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer"
                        >
                          Go to Task
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDismissAlert(alert.id)}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer"
                      >
                        Acknowledge
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        </>
        )}
        </PullToRefresh>
      </main>

      {/* Frontline Bottom Navigation Bar adopting image_b391380a.png */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0D1A15]/95 backdrop-blur-md border-t border-emerald-200/80 dark:border-emerald-800/60 py-1.5 px-4 shadow-lg pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-md mx-auto flex items-center justify-between px-6">
          {/* 1. Tasks */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('tasks');
              setActiveRecordAction(null);
            }}
            className={`flex flex-col items-center justify-center min-w-[64px] py-1 cursor-pointer transition-colors ${
              activeTab === 'tasks'
                ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                : 'text-stone-500 hover:text-emerald-700 dark:text-stone-400 font-medium'
            }`}
          >
            <div className="relative">
              <CalendarCheck className="w-6 h-6 stroke-[2.2]" />
              {totalPendingDisplayCount > 0 && (
                <span className="absolute -top-1 -right-2 px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-emerald-600 text-white leading-none">
                  {totalPendingDisplayCount}
                </span>
              )}
            </div>
            <span className="text-xs mt-1">Tasks</span>
          </button>

          {/* 2. Record (Floating Dark Green Circular Button) */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('record');
            }}
            className="flex flex-col items-center justify-center -mt-6 group cursor-pointer focus:outline-none"
          >
            <div className="w-13 h-13 rounded-full bg-[#0e382c] hover:bg-[#144f3e] text-white flex items-center justify-center shadow-lg border-[3px] border-white dark:border-[#0D1A15] transition-transform active:scale-95 group-hover:scale-105">
              <Plus className="w-7 h-7 stroke-[2.8]" />
            </div>
            <span
              className={`text-xs mt-1 font-bold ${
                activeTab === 'record'
                  ? 'text-[#0e382c] dark:text-emerald-400 font-extrabold'
                  : 'text-[#0e382c] dark:text-emerald-400'
              }`}
            >
              Record
            </span>
          </button>

          {/* 3. Goats */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('goats');
              setSelectedGoatProfile(null);
              setSelectedKidProfile(null);
              setActiveRecordAction(null);
            }}
            className={`flex flex-col items-center justify-center min-w-[64px] py-1 cursor-pointer transition-colors ${
              activeTab === 'goats'
                ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                : 'text-stone-500 hover:text-emerald-700 dark:text-stone-400 font-medium'
            }`}
          >
            <GoatHeadIcon className="w-6 h-6" />
            <span className="text-xs mt-1">Goats</span>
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

      {/* Global Animal Record Detail Modal for Staff (Exact same profile & weigh-in view as owners) */}
      <AnimalRecordDetailModal
        isOpen={Boolean(fullDetailGoat)}
        onClose={() => setFullDetailGoat(null)}
        goat={fullDetailGoat}
        onSelectGoatByTag={(tagNumber) => {
          const target = goats.find(
            g => (g.tag_number || '').replace(/^#+/, '').trim().toLowerCase() === tagNumber.replace(/^#+/, '').trim().toLowerCase()
          );
          if (target) {
            setFullDetailGoat(target);
          }
        }}
      />
    </div>
  );
};
