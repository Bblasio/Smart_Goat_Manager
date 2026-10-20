import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useUnits } from '../context/UnitsContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { GoatRecord, KidGrowthRecord, FarmTaskItem, ExpenseCategory } from '../types';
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
  Heart,
  Baby,
  Scale,
  ShoppingBag,
  Sparkles,
  CheckSquare,
  Calendar,
  AlertCircle,
  Plus,
} from 'lucide-react';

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
  // 1. TASKS: Standard Daily Tasks (Non-medical, Pending & Completed)
  // -------------------------------------------------------------
  const [taskTab, setTaskTab] = useState<'pending' | 'completed'>('pending');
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

  const completedTasks = useMemo(() => {
    return staffDailyTasks.filter(t => t.is_completed);
  }, [staffDailyTasks]);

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
          `${staffName} logged health checkup for #${goat.tag_number} - Status updated to ${sickStatus}`,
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

  // 2. Report Death (Mortality)
  const [deathTag, setDeathTag] = useState('');
  const [deathDate, setDeathDate] = useState(todayStr);
  const [deathCause, setDeathCause] = useState('Pneumonia');
  const [deathCustomCause, setDeathCustomCause] = useState('');
  const [deathLocation, setDeathLocation] = useState('');
  const [deathObservations, setDeathObservations] = useState('');

  const handleSubmitDeathReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deathTag.trim()) {
      showToast('Select goat tag', 'error');
      return;
    }
    const goat = goats.find(g => g.tag_number.toLowerCase() === deathTag.trim().toLowerCase());
    if (!goat) {
      showToast(`Goat #${deathTag} not found`, 'error');
      return;
    }

    await runWithLoading(
      async () => {
        const finalCause = deathCause === 'Other' ? deathCustomCause.trim() || 'Unknown' : deathCause;
        await addMortality({
          goat_id: goat.tag_number,
          goat_name: goat.name,
          breed: goat.breed,
          gender: goat.gender,
          death_date: deathDate,
          death_cause: finalCause,
          custom_cause: deathCause === 'Other' ? deathCustomCause.trim() : undefined,
          death_age: goat.dob ? `Born ${goat.dob}` : 'Adult',
          death_notes: `Location: ${deathLocation.trim() || 'Barn'}. Sighting: ${deathObservations.trim() || 'Found during daily chores'}`,
        });

        await updateGoat(goat.id, {
          status: 'Deceased',
        });

        await logActivity(
          `${staffName} reported death of #${goat.tag_number} (${finalCause})`,
          'Health',
          `Location: ${deathLocation || 'Farm'}`
        );

        showToast(`Mortality report submitted for #${goat.tag_number}`, 'success');
        setDeathTag('');
        setDeathLocation('');
        setDeathObservations('');
        setDeathCustomCause('');
        setActiveRecordAction(null);
      },
      'Submitting Mortality Report...',
      `Setting #${goat.tag_number} status to Deceased`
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

        await logActivity(
          `${staffName} started Doe Flushing protocol for #${doe.tag_number}`,
          'Breeding',
          `Target BCS: ${flushTargetBCS}`
        );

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

        await logActivity(
          `${staffName} recorded Buck Prep for #${buck.tag_number}`,
          'Breeding',
          buckSoundness
        );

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
    const doe = doesHerd.find(g => g.tag_number.toLowerCase() === mateDoeTag.trim().toLowerCase());
    const buck = bucksHerd.find(g => g.tag_number.toLowerCase() === mateBuckTag.trim().toLowerCase());
    if (!doe || !buck) {
      showToast('Doe or Buck not found', 'error');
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
          notes: `Mating type: ${mateType}. Handled by ${staffName}. ${mateNotes}`.trim(),
        });

        await updateGoat(doe.id, {
          status: 'Pregnant',
        });

        await logActivity(
          `${staffName} logged mating: Doe #${doe.tag_number} x Buck #${buck.tag_number}`,
          'Breeding',
          `Expected: ${projectedDueDate}`
        );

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
          `${staffName} recorded birth for Dam #${dam.tag_number} (${bornAliveCount} alive)`,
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
          `${staffName} weighed kid #${kid.kid_tag}: updated to ${weight} kg`,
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

        await logActivity(
          `${staffName} issued stock: ${stockQuantity} ${selectedStockItemInfo?.unit || 'units'} of ${selectedStockItemInfo?.name || 'item'}`,
          'Feed',
          stockPurpose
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
          `${staffName} logged machinery ${machineActionType}: ${item.name}`,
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

        await logActivity(
          `${staffName} recorded farm expense: ${formatCurrency(expAmount)} for ${expTitle}`,
          'General',
          `Category: ${expCategory}`
        );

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

  // 10. Record Sale
  const [saleType, setSaleType] = useState<'Live Goat' | 'Meat / Carcass' | 'Milk' | 'Manure' | 'Byproducts'>('Live Goat');
  const [saleGoatTag, setSaleGoatTag] = useState('');
  const [saleDescription, setSaleDescription] = useState('');
  const [saleBuyerName, setSaleBuyerName] = useState('');
  const [saleBuyerPhone, setSaleBuyerPhone] = useState('');
  const [saleAmount, setSaleAmount] = useState<number>(0);
  const [salePaymentMethod, setSalePaymentMethod] = useState<'Cash' | 'M-Pesa' | 'Bank Transfer'>('Cash');
  const [saleDate, setSaleDate] = useState(todayStr);

  const handleSubmitSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saleAmount <= 0) {
      showToast('Enter valid sale price', 'error');
      return;
    }
    if (saleType === 'Live Goat' && !saleGoatTag.trim()) {
      showToast('Select goat tag for live sale', 'error');
      return;
    }

    await runWithLoading(
      async () => {
        let goatRecord: GoatRecord | undefined;
        if (saleType === 'Live Goat') {
          goatRecord = goats.find(g => g.tag_number.toLowerCase() === saleGoatTag.trim().toLowerCase());
          if (!goatRecord) {
            showToast(`Goat #${saleGoatTag} not found`, 'error');
            return;
          }
        }

        await addSale({
          goat_id: saleType === 'Live Goat' ? (goatRecord?.tag_number || saleGoatTag) : (saleDescription || saleType),
          buyer_name: saleBuyerName.trim() || 'Customer',
          price: Number(saleAmount),
          sale_date: saleDate || todayStr,
          seller_name: staffName,
        });

        if (saleType === 'Live Goat' && goatRecord) {
          await updateGoat(goatRecord.id, {
            status: 'Sold',
          });
        }

        await logActivity(
          `${staffName} recorded sale: ${saleType === 'Live Goat' ? `Live Goat #${saleGoatTag}` : saleDescription} for ${formatCurrency(saleAmount)}`,
          'General',
          `Buyer: ${saleBuyerName || 'Customer'}`
        );

        showToast(`Sale recorded for ${formatCurrency(saleAmount)}`, 'success');
        setSaleGoatTag('');
        setSaleDescription('');
        setSaleBuyerName('');
        setSaleBuyerPhone('');
        setSaleAmount(0);
        setActiveRecordAction(null);
      },
      'Recording Farm Sale...',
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
      icon: Heart,
    },
    {
      id: 'birth' as const,
      label: 'Record Birth',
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
    <div className="min-h-screen bg-stone-50 dark:bg-[#121413] text-stone-900 dark:text-stone-100 pb-20 sm:pb-8">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#181a19]/95 backdrop-blur-md border-b border-stone-200 dark:border-stone-800 px-4 py-3 shadow-2xs">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-2xs">
              SF
            </div>
            <div>
              <h1 className="font-bold text-stone-900 dark:text-stone-100 text-base leading-tight">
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
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer"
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

        {/* Desktop & Tablet Top Nav Switcher */}
        <div className="hidden sm:flex max-w-4xl mx-auto items-center gap-2 pt-3 mt-1 border-t border-stone-100 dark:border-stone-800/80">
          <button
            type="button"
            onClick={() => {
              setActiveTab('tasks');
              setActiveRecordAction(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'tasks'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Tasks ({pendingTasks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('goats');
              setSelectedGoatProfile(null);
              setActiveRecordAction(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'goats'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Search className="w-4 h-4" />
            <span>Goats</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('record');
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'record'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('alerts');
              setActiveRecordAction(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'alerts'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>Alerts ({activeAlerts.length})</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-4xl mx-auto px-4 py-5">
        {/* ========================================================= */}
        {/* TAB 1: TASKS (Daily Tasks Module - Clean & Simple) */}
        {/* ========================================================= */}
        {activeTab === 'tasks' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl">
                <button
                  type="button"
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
                  onClick={() => setTaskTab('completed')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    taskTab === 'completed'
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Completed ({completedTasks.length})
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

            {/* Task list */}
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
            ) : completedTasks.length === 0 ? (
              <div className="p-10 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
                <CheckSquare className="w-10 h-10 text-stone-400 mx-auto mb-2" />
                <p className="font-bold text-stone-600 dark:text-stone-400 text-sm">No Completed Tasks</p>
              </div>
            ) : (
              <div className="space-y-2">
                {completedTasks.map(task => (
                  <div
                    key={task.id}
                    className="p-3 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 opacity-75 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-800 dark:text-stone-200 line-through">
                        {task.title}
                      </p>
                      {task.due_date && <p className="text-xs text-stone-400">{task.due_date}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task)}
                      className="text-xs text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 font-semibold cursor-pointer"
                    >
                      Reopen
                    </button>
                  </div>
                ))}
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
              <div className="space-y-2.5">
                <div className="flex flex-col gap-2">
                  {RECORD_ACTION_MENU.map(action => {
                    const Icon = action.icon;
                    return (
                      <button
                        key={action.id}
                        type="button"
                        onClick={() => setActiveRecordAction(action.id)}
                        className="w-full p-4 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 hover:border-emerald-500 shadow-2xs hover:shadow-xs transition-all cursor-pointer flex items-center justify-between gap-3 text-left"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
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

                {/* 2. REPORT DEATH */}
                {activeRecordAction === 'death' && (
                  <form onSubmit={handleSubmitDeathReport} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center gap-2">
                      <Skull className="w-5 h-5 text-rose-600" />
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Report Goat Mortality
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
                          list="death-goats-list"
                          placeholder="e.g. GT-045"
                          value={deathTag}
                          onChange={e => setDeathTag(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm font-semibold"
                        />
                        <datalist id="death-goats-list">
                          {activeHerdGoats.map(g => (
                            <option key={g.id} value={g.tag_number}>
                              #{g.tag_number} - {g.name || g.breed} ({g.gender})
                            </option>
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Date of Death *
                        </label>
                        <input
                          type="date"
                          required
                          value={deathDate}
                          onChange={e => setDeathDate(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                        Suspected Cause of Death *
                      </label>
                      <select
                        value={deathCause}
                        onChange={e => setDeathCause(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer font-semibold"
                      >
                        <option value="Pneumonia">Pneumonia</option>
                        <option value="Enterotoxemia (Pulpy Kidney)">Enterotoxemia</option>
                        <option value="Bloat">Bloat</option>
                        <option value="Severe Diarrhea / Dehydration">Severe Diarrhea</option>
                        <option value="Predator Attack">Predator Attack</option>
                        <option value="Physical Injury">Physical Injury</option>
                        <option value="Stillborn">Stillborn</option>
                        <option value="Old Age">Old Age</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    {deathCause === 'Other' && (
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Specify Cause
                        </label>
                        <input
                          type="text"
                          value={deathCustomCause}
                          onChange={e => setDeathCustomCause(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Location Found
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Barn 2, Pasture 4..."
                          value={deathLocation}
                          onChange={e => setDeathLocation(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Observations
                        </label>
                        <input
                          type="text"
                          value={deathObservations}
                          onChange={e => setDeathObservations(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Submit Mortality Log
                    </button>
                  </form>
                )}

                {/* 3. DOE FLUSHING & BUCK PREP */}
                {activeRecordAction === 'pre_breeding' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-1.5 p-1 bg-stone-100 dark:bg-stone-800 rounded-xl max-w-xs">
                      <button
                        type="button"
                        onClick={() => setPreBreedingTab('flushing')}
                        className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          preBreedingTab === 'flushing'
                            ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                            : 'text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        Doe Flushing
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreBreedingTab('buck_prep')}
                        className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          preBreedingTab === 'buck_prep'
                            ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                            : 'text-stone-600 dark:text-stone-400'
                        }`}
                      >
                        Buck Prep
                      </button>
                    </div>

                    {preBreedingTab === 'flushing' ? (
                      <form onSubmit={handleSubmitFlushing} className="space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Doe Tag # *
                            </label>
                            <input
                              type="text"
                              required
                              list="flushing-does-list"
                              placeholder="e.g. GT-045"
                              value={flushDoeTag}
                              onChange={e => setFlushDoeTag(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm font-semibold"
                            />
                            <datalist id="flushing-does-list">
                              {doesHerd.map(g => (
                                <option key={g.id} value={g.tag_number}>
                                  #{g.tag_number} - {g.name || g.breed}
                                </option>
                              ))}
                            </datalist>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Start Date *
                            </label>
                            <input
                              type="date"
                              required
                              value={flushStartDate}
                              onChange={e => setFlushStartDate(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                            Feeding Program
                          </label>
                          <input
                            type="text"
                            required
                            value={flushDiet}
                            onChange={e => setFlushDiet(e.target.value)}
                            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Target BCS
                            </label>
                            <select
                              value={flushTargetBCS}
                              onChange={e => setFlushTargetBCS(parseFloat(e.target.value))}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                            >
                              <option value="3.0">3.0 - Moderate</option>
                              <option value="3.5">3.5 - Good</option>
                              <option value="4.0">4.0 - Heavy</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Mineral Supplement
                            </label>
                            <input
                              type="text"
                              value={flushMinerals}
                              onChange={e => setFlushMinerals(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                            />
                          </div>
                        </div>

                        <button
                          type="submit"
                          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                        >
                          Save Doe Flushing
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleSubmitBuckPrep} className="space-y-3.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Buck Tag # *
                            </label>
                            <input
                              type="text"
                              required
                              list="prep-bucks-list"
                              placeholder="e.g. GT-002"
                              value={buckTag}
                              onChange={e => setBuckTag(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm font-semibold"
                            />
                            <datalist id="prep-bucks-list">
                              {bucksHerd.map(g => (
                                <option key={g.id} value={g.tag_number}>
                                  #{g.tag_number} - {g.name || g.breed}
                                </option>
                              ))}
                            </datalist>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                              Inspection Date *
                            </label>
                            <input
                              type="date"
                              required
                              value={buckInspectionDate}
                              onChange={e => setBuckInspectionDate(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                            Breeding Soundness
                          </label>
                          <input
                            type="text"
                            required
                            value={buckSoundness}
                            onChange={e => setBuckSoundness(e.target.value)}
                            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                          />
                        </div>

                        <button
                          type="submit"
                          className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                        >
                          Save Buck Prep
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {/* 4. LOG MATING */}
                {activeRecordAction === 'mating' && (
                  <form onSubmit={handleSubmitMating} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center gap-2">
                      <Heart className="w-5 h-5 text-pink-600" />
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Log Mating Record
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Doe Tag # *
                        </label>
                        <input
                          type="text"
                          required
                          list="mating-does-list"
                          placeholder="e.g. GT-045"
                          value={mateDoeTag}
                          onChange={e => setMateDoeTag(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm font-semibold"
                        />
                        <datalist id="mating-does-list">
                          {doesHerd.map(g => (
                            <option key={g.id} value={g.tag_number}>
                              #{g.tag_number} - {g.name || g.breed}
                            </option>
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Buck Tag # *
                        </label>
                        <input
                          type="text"
                          required
                          list="mating-bucks-list"
                          placeholder="e.g. GT-002"
                          value={mateBuckTag}
                          onChange={e => setMateBuckTag(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm font-semibold"
                        />
                        <datalist id="mating-bucks-list">
                          {bucksHerd.map(g => (
                            <option key={g.id} value={g.tag_number}>
                              #{g.tag_number} - {g.name || g.breed}
                            </option>
                          ))}
                        </datalist>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Mating Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={mateDate}
                          onChange={e => setMateDate(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Mating Type
                        </label>
                        <select
                          value={mateType}
                          onChange={e => setMateType(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer font-semibold"
                        >
                          <option value="Natural Pen Mating">Natural Pen Mating</option>
                          <option value="Hand Mating">Hand Mating</option>
                          <option value="Artificial Insemination (AI)">Artificial Insemination</option>
                        </select>
                      </div>
                    </div>

                    {projectedDueDate && (
                      <div className="p-3 bg-pink-50 dark:bg-pink-950/40 rounded-xl text-xs text-pink-900 dark:text-pink-300 font-semibold flex items-center justify-between">
                        <span>Expected Kidding Date:</span>
                        <strong>{projectedDueDate}</strong>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-pink-600 hover:bg-pink-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Log Mating
                    </button>
                  </form>
                )}

                {/* 5. RECORD BIRTH */}
                {activeRecordAction === 'birth' && (
                  <form onSubmit={handleSubmitBirth} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center gap-2">
                      <Baby className="w-5 h-5 text-emerald-600" />
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Record Birth & Kidding
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Dam Tag # *
                        </label>
                        <input
                          type="text"
                          required
                          list="kidding-does-list"
                          placeholder="e.g. GT-045"
                          value={birthDamTag}
                          onChange={e => setBirthDamTag(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm font-semibold"
                        />
                        <datalist id="kidding-does-list">
                          {doesHerd.map(g => (
                            <option key={g.id} value={g.tag_number}>
                              #{g.tag_number} - {g.name || g.breed}
                            </option>
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Sire Tag #
                        </label>
                        <input
                          type="text"
                          list="kidding-bucks-list"
                          placeholder="e.g. GT-002"
                          value={birthSireTag}
                          onChange={e => setBirthSireTag(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                        />
                        <datalist id="kidding-bucks-list">
                          {bucksHerd.map(g => (
                            <option key={g.id} value={g.tag_number}>
                              #{g.tag_number} - {g.name || g.breed}
                            </option>
                          ))}
                        </datalist>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Kidding Date *
                        </label>
                        <input
                          type="date"
                          required
                          value={birthDate}
                          onChange={e => setBirthDate(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Kids Alive
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="5"
                          required
                          value={bornAliveCount}
                          onChange={e => setBornAliveCount(parseInt(e.target.value) || 0)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Stillborn
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="3"
                          value={stillbornCount}
                          onChange={e => setStillbornCount(parseInt(e.target.value) || 0)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    {bornAliveCount > 0 && (
                      <div className="p-3 bg-stone-50 dark:bg-stone-800/60 rounded-xl space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                              Kid Tag # *
                            </label>
                            <input
                              type="text"
                              required
                              placeholder="e.g. KD-101"
                              value={kid1Tag}
                              onChange={e => setKid1Tag(e.target.value)}
                              className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                              Gender
                            </label>
                            <select
                              value={kid1Gender}
                              onChange={e => setKid1Gender(e.target.value as any)}
                              className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                            >
                              <option value="Female">Female</option>
                              <option value="Male">Male</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-stone-600 dark:text-stone-400 mb-1">
                              Birth Weight (kg)
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              required
                              value={kid1Weight}
                              onChange={e => setKid1Weight(parseFloat(e.target.value))}
                              className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Save Kidding Record
                    </button>
                  </form>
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

                {/* 10. RECORD SALE */}
                {activeRecordAction === 'sales' && (
                  <form onSubmit={handleSubmitSale} className="space-y-4">
                    <div className="border-b border-stone-100 dark:border-stone-800 pb-3 flex items-center gap-2">
                      <ShoppingBag className="w-5 h-5 text-emerald-600" />
                      <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                        Record Farm Sale
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Sale Type *
                        </label>
                        <select
                          value={saleType}
                          onChange={e => setSaleType(e.target.value as any)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer font-semibold"
                        >
                          <option value="Live Goat">Live Goat</option>
                          <option value="Meat / Carcass">Meat / Carcass</option>
                          <option value="Milk">Fresh Milk</option>
                          <option value="Manure">Organic Manure</option>
                          <option value="Byproducts">Byproducts / Skins</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          {saleType === 'Live Goat' ? 'Goat Tag # *' : 'Description *'}
                        </label>
                        {saleType === 'Live Goat' ? (
                          <>
                            <input
                              type="text"
                              required
                              list="sale-goats-list"
                              placeholder="e.g. GT-088"
                              value={saleGoatTag}
                              onChange={e => setSaleGoatTag(e.target.value)}
                              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm font-semibold"
                            />
                            <datalist id="sale-goats-list">
                              {activeHerdGoats.map(g => (
                                <option key={g.id} value={g.tag_number}>
                                  #{g.tag_number} - {g.name || g.breed} ({g.gender})
                                </option>
                              ))}
                            </datalist>
                          </>
                        ) : (
                          <input
                            type="text"
                            required
                            placeholder="e.g. 50 Liters milk"
                            value={saleDescription}
                            onChange={e => setSaleDescription(e.target.value)}
                            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                          />
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Buyer Name *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Buyer name"
                          value={saleBuyerName}
                          onChange={e => setSaleBuyerName(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Buyer Phone
                        </label>
                        <input
                          type="tel"
                          placeholder="Phone number"
                          value={saleBuyerPhone}
                          onChange={e => setSaleBuyerPhone(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Sale Price ({currency}) *
                        </label>
                        <input
                          type="number"
                          required
                          min="1"
                          value={saleAmount}
                          onChange={e => setSaleAmount(parseFloat(e.target.value) || 0)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Payment Method
                        </label>
                        <select
                          value={salePaymentMethod}
                          onChange={e => setSalePaymentMethod(e.target.value as any)}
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
                          value={saleDate}
                          onChange={e => setSaleDate(e.target.value)}
                          className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                    >
                      Record Sale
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

      {/* Mobile Bottom Navigation Bar */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#181a19]/95 backdrop-blur-md border-t border-stone-200 dark:border-stone-800 py-2 px-3 flex items-center justify-around shadow-lg">
        <button
          type="button"
          onClick={() => {
            setActiveTab('tasks');
            setActiveRecordAction(null);
          }}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'tasks' ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-500'
          }`}
        >
          <CheckSquare className="w-5 h-5" />
          <span>Tasks</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('goats');
            setSelectedGoatProfile(null);
            setActiveRecordAction(null);
          }}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'goats' ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-500'
          }`}
        >
          <Search className="w-5 h-5" />
          <span>Goats</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('record');
          }}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'record' ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-500'
          }`}
        >
          <PlusCircle className="w-5 h-5" />
          <span>Record</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('alerts');
            setActiveRecordAction(null);
          }}
          className={`relative flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'alerts' ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-500'
          }`}
        >
          <Bell className="w-5 h-5" />
          <span>Alerts</span>
          {activeAlerts.length > 0 && (
            <span className="absolute top-0 right-3 w-2 h-2 rounded-full bg-rose-500" />
          )}
        </button>
      </nav>
    </div>
  );
};
