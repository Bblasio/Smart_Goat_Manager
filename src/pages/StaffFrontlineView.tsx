import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useUnits } from '../context/UnitsContext';
import { GoatRecord, QuarantineRoutineItem, MatingMethod } from '../types';
import {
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
  Layers,
  ShieldCheck,
  Check,
  ChevronRight,
  Upload,
  Camera,
  X,
  Package,
  Wrench,
  Receipt,
  UserCheck,
  ArrowRight,
  LogOut,
  RefreshCw,
} from 'lucide-react';

export const StaffFrontlineView: React.FC = () => {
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
    doeFlushingRecords,
    addDoeFlushingRecord,
    updateDoeFlushingRecord,
    buckConditioningRecords,
    addBuckConditioningRecord,
    breeding,
    addBreeding,
    kidGrowthRecords,
    addKidGrowthRecord,
    updateKidGrowthRecord,
    feeds,
    updateFeed,
    fodder,
    harvestFodder,
    farmInputs,
    updateFarmInput,
    machinery,
    updateMachinery,
    expenses,
    addExpense,
    sales,
    stockMovements,
    addStockMovement,
    health,
    addHealth,
    updateQuarantineRoutine,
    logActivity,
  } = useFarm();

  const { showToast } = useToast();
  const { currency, weightUnit, formatWeight } = useUnits();

  // 4 Core Main Navigation Pages
  type StaffTab = 'today' | 'goats' | 'record' | 'alerts';
  const [activeTab, setActiveTab] = useState<StaffTab>('today');

  // Sub-pages in "Today"
  const [todaySubTab, setTodaySubTab] = useState<'tasks' | 'quarantine'>('tasks');

  // Sub-page in "Goats": selected goat profile
  const [selectedGoatProfile, setSelectedGoatProfile] = useState<GoatRecord | null>(null);
  const [goatSearchQuery, setGoatSearchQuery] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<'ALL' | 'A' | 'B' | 'C' | 'D'>('ALL');

  // Sub-pages in "Record"
  type RecordSubAction =
    | 'sick'
    | 'death'
    | 'flushing'
    | 'buck'
    | 'mating'
    | 'delivery'
    | 'weigh'
    | 'stock'
    | 'harvest'
    | 'machine'
    | 'expense'
    | 'sold';
  const [activeRecordAction, setActiveRecordAction] = useState<RecordSubAction>('sick');

  const staffName = activeStaffUser?.full_name || 'Farm Staff';

  // -------------------------------------------------------------
  // 1. TODAY DATA: Tasks & Staff Quarantine (Day 1 & Day 21)
  // -------------------------------------------------------------
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const staffTasks = useMemo(() => {
    return farmTasks.filter(t => !t.is_completed);
  }, [farmTasks]);

  const completedTodayTasks = useMemo(() => {
    return farmTasks.filter(t => t.is_completed);
  }, [farmTasks]);

  // Quarantine goats with Staff-actionable routines (Day 1 Deworming, Day 21 Hoof Trim)
  const quarantineGoats = useMemo(() => {
    return goats.filter(g => g.status === 'Quarantine');
  }, [goats]);

  const handleMarkTaskDone = async (taskId: string, title?: string) => {
    try {
      await toggleTaskDone(taskId, true, title);
      showToast('Task marked as completed', 'success');
    } catch {
      showToast('Failed to update task', 'error');
    }
  };

  const handleCompleteStaffRoutine = async (
    goatTag: string,
    routineId: string,
    routineName: string
  ) => {
    try {
      await updateQuarantineRoutine(goatTag, routineId, true, staffName, 'Completed routine check');
      showToast(`${routineName} marked complete for #${goatTag}`, 'success');
    } catch {
      showToast('Could not record quarantine routine', 'error');
    }
  };

  // -------------------------------------------------------------
  // 2. GOATS: Search and View-only (No price)
  // -------------------------------------------------------------
  const filteredGoats = useMemo(() => {
    return goats.filter(g => {
      if (g.status === 'Dead') return false;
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

  // -------------------------------------------------------------
  // 3. RECORD FORMS STATE
  // -------------------------------------------------------------
  // A. Sick Goat Form
  const [sickTag, setSickTag] = useState('');
  const [sickSymptoms, setSickSymptoms] = useState<string[]>([]);
  const [sickCustomSymptoms, setSickCustomSymptoms] = useState('');
  const [sickDuration, setSickDuration] = useState('1 day');
  const [sickPhoto, setSickPhoto] = useState<string>('');
  const [sickNotes, setSickNotes] = useState('');

  // B. Report Death Form
  const [deathTag, setDeathTag] = useState('');
  const [deathLocation, setDeathLocation] = useState('');
  const [deathDate, setDeathDate] = useState(todayStr);
  const [deathObservations, setDeathObservations] = useState('');
  const [deathPhoto, setDeathPhoto] = useState('');

  // C. Doe Flushing Form
  const [flushDoeTag, setFlushDoeTag] = useState('');
  const [flushDiet, setFlushDiet] = useState('Concentrate 300g/day + High Protein Forage + Mineral Salt');
  const [flushStartDate, setFlushStartDate] = useState(todayStr);

  // D. Buck Conditioning Form
  const [buckTag, setBuckTag] = useState('');
  const [buckFeed, setBuckFeed] = useState('High Energy Ration + Legume Hay + Vitamin E');
  const [buckStartDate, setBuckStartDate] = useState(todayStr);

  // E. Log Mating Form
  const [matingDoeTag, setMatingDoeTag] = useState('');
  const [matingBuckTag, setMatingBuckTag] = useState('');
  const [matingDate, setMatingDate] = useState(todayStr);
  const [matingType, setMatingType] = useState<MatingMethod>('Pasture-mated');
  const [matingGroup, setMatingGroup] = useState<string>('A');

  // F. Record Delivery Form
  const [deliveryDoeTag, setDeliveryDoeTag] = useState('');
  const [deliveryDate, setDeliveryDate] = useState(todayStr);
  const [kidsList, setKidsList] = useState<Array<{ tag: string; gender: 'Male' | 'Female'; weight: number; status: 'Alive' | 'Stillborn' }>>([
    { tag: '', gender: 'Female', weight: 3.2, status: 'Alive' },
  ]);

  // G. Weigh Kids Form
  const [weighKidTag, setWeighKidTag] = useState('');
  const [weighValue, setWeighValue] = useState<number>(5.0);
  const [weighDate, setWeighDate] = useState(todayStr);

  // H. Use Stock Form
  const [stockType, setStockType] = useState<'feed' | 'fodder' | 'input'>('feed');
  const [stockItemId, setStockItemId] = useState('');
  const [stockAmount, setStockAmount] = useState<number>(10);
  const [stockPurpose, setStockPurpose] = useState('');

  // I. Fodder Harvest Form
  const [harvestPlot, setHarvestPlot] = useState('Field 1 (Super Napier)');
  const [harvestKg, setHarvestKg] = useState<number>(150);
  const [harvestFodderId, setHarvestFodderId] = useState('');

  // J. Machine Report Form
  const [machineId, setMachineId] = useState('');
  const [machineActionType, setMachineActionType] = useState<'Fault' | 'Service'>('Fault');
  const [machineDesc, setMachineDesc] = useState('');
  const [machinePhoto, setMachinePhoto] = useState('');

  // K. Log Expense Form
  const [expenseCat, setExpenseCat] = useState<'Feed' | 'Vet' | 'Equipment' | 'Labor' | 'Other'>('Feed');
  const [expenseTitle, setExpenseTitle] = useState('');
  const [expenseAmount, setExpenseAmount] = useState<number>(0);
  const [expensePhoto, setExpensePhoto] = useState('');

  // L. Release Sold Goat Form
  const [soldGoatTag, setSoldGoatTag] = useState('');
  const [buyerName, setBuyerName] = useState('');

  // -------------------------------------------------------------
  // RECORD SUBMISSIONS HANDLERS
  // -------------------------------------------------------------

  // 1. Submit Sick Goat Report
  const handleSubmitSickReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sickTag.trim()) {
      showToast('Select a goat tag', 'error');
      return;
    }
    const cleanTag = sickTag.trim().toUpperCase();
    const goat = goats.find(g => g.tag_number.toUpperCase() === cleanTag);
    if (!goat) {
      showToast(`Goat #${cleanTag} not found`, 'error');
      return;
    }

    try {
      const allSymptoms = [...sickSymptoms, sickCustomSymptoms.trim()].filter(Boolean).join(', ');
      // Update goat status to Observation
      await updateGoat(goat.id, { status: 'Observation' });

      // Create clinical health record
      await addHealth({
        goat_id: goat.id,
        condition: `Staff Observation: ${allSymptoms || 'General Lethargy'}`,
        treatment: 'Pending Veterinary Examination',
        checkup_date: todayStr,
        checkup_type: 'Illness',
        status: 'Observation',
        vet_name: 'Staff Reported',
        notes: `Reported by ${staffName}. Duration: ${sickDuration}. Notes: ${sickNotes}`,
        date: todayStr,
        type: 'Illness',
        diagnosis: `Staff Observation: ${allSymptoms || 'General Lethargy'}`,
      });

      // Create urgent clinical task for Vet
      await addFarmTask({
        title: `Clinical Exam: Sick Goat #${cleanTag}`,
        category: 'health',
        due_date: todayStr,
        urgency: 'urgent',
        description: `Staff ${staffName} reported symptoms: ${allSymptoms}. Duration: ${sickDuration}`,
        goat_id: goat.id,
        tag: cleanTag,
        is_completed: false,
        created_by: staffName,
      });

      await logActivity(
        `${staffName} reported sick goat #${cleanTag}`,
        'Health',
        `Symptoms: ${allSymptoms || 'Unspecified'} • Duration: ${sickDuration}`
      );

      showToast(`Reported #${cleanTag}. Flagged for Veterinary Triage.`, 'success');
      setSickTag('');
      setSickSymptoms([]);
      setSickCustomSymptoms('');
      setSickNotes('');
      setSickPhoto('');
      setActiveTab('today');
    } catch {
      showToast('Failed to log sick report', 'error');
    }
  };

  // 2. Submit Death Report (Sighting -> Awaiting Vet)
  const handleSubmitDeathReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deathTag.trim()) {
      showToast('Select a goat tag', 'error');
      return;
    }
    const cleanTag = deathTag.trim().toUpperCase();
    const goat = goats.find(g => g.tag_number.toUpperCase() === cleanTag);
    if (!goat) {
      showToast(`Goat #${cleanTag} not found`, 'error');
      return;
    }

    try {
      // Flag awaiting vet: blocked from mating, tasks, and sale, but still counted until Vet confirms!
      await updateGoat(goat.id, {
        status: 'Awaiting Vet',
        awaiting_vet_confirmation: true,
        death_reported_by: staffName,
        death_reported_at: new Date().toISOString(),
        death_sighting_notes: `Found at: ${deathLocation}. Observations: ${deathObservations}`,
        death_sighting_photo: deathPhoto || undefined,
      });

      // Create task for Vet
      await addFarmTask({
        title: `Verify Death & Cause: Goat #${cleanTag}`,
        category: 'health',
        due_date: todayStr,
        urgency: 'urgent',
        description: `Staff ${staffName} reported death sighting at ${deathLocation}. Awaiting veterinary autopsy and cause certification.`,
        goat_id: goat.id,
        tag: cleanTag,
        is_completed: false,
        created_by: staffName,
      });

      await logActivity(
        `${staffName} reported death sighting for Goat #${cleanTag}`,
        'Mortality',
        `Location: ${deathLocation} • Sighting logged as Awaiting Vet verification`
      );

      showToast(`Goat #${cleanTag} flagged Awaiting Vet. Veterinary officer alerted.`, 'warning');
      setDeathTag('');
      setDeathLocation('');
      setDeathObservations('');
      setDeathPhoto('');
      setActiveTab('today');
    } catch {
      showToast('Failed to record mortality sighting', 'error');
    }
  };

  // 3. Submit Doe Flushing
  const handleSubmitFlushing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flushDoeTag.trim()) {
      showToast('Enter Doe tag', 'error');
      return;
    }
    const cleanTag = flushDoeTag.trim().toUpperCase();
    try {
      await addDoeFlushingRecord({
        doe_tag: cleanTag,
        feeding_program: flushDiet,
        start_date: flushStartDate,
        end_date: new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0],
        body_condition: 'Moderate',
        status: 'Ongoing',
        notes: `Enrolled by ${staffName}`,
      });
      showToast(`Doe #${cleanTag} enrolled in flushing program`, 'success');
      setFlushDoeTag('');
      setActiveTab('today');
    } catch {
      showToast('Failed to record flushing', 'error');
    }
  };

  // 4. Submit Buck Conditioning
  const handleSubmitBuckConditioning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buckTag.trim()) {
      showToast('Enter Buck tag', 'error');
      return;
    }
    const cleanTag = buckTag.trim().toUpperCase();
    try {
      await addBuckConditioningRecord({
        buck_tag: cleanTag,
        start_date: buckStartDate,
        end_date: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        body_condition: 'Good',
        health_status: 'Healthy',
        breeding_readiness: 'Conditioning',
        notes: `Conditioning ration: ${buckFeed}. Assigned by ${staffName}`,
      });

      // Task for Vet to inspect buck when ready
      await addFarmTask({
        title: `Buck Breeding Soundness Exam: #${cleanTag}`,
        category: 'health',
        due_date: new Date(Date.now() + 21 * 86400000).toISOString().split('T')[0],
        urgency: 'routine',
        description: `Inspect conditioned buck #${cleanTag} and certify ready for mating.`,
        tag: cleanTag,
        is_completed: false,
        created_by: staffName,
      });

      showToast(`Buck #${cleanTag} enrolled in conditioning. Vet check scheduled.`, 'success');
      setBuckTag('');
      setActiveTab('today');
    } catch {
      showToast('Failed to record buck conditioning', 'error');
    }
  };

  // 5. Submit Mating Log
  const handleSubmitMating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matingDoeTag.trim() || !matingBuckTag.trim()) {
      showToast('Select both doe and buck', 'error');
      return;
    }
    const cleanDoe = matingDoeTag.trim().toUpperCase();
    const cleanBuck = matingBuckTag.trim().toUpperCase();
    const matingMs = new Date(matingDate).getTime();
    const expectedBirth = new Date(matingMs + 150 * 86400000).toISOString().split('T')[0];
    const ultrasoundDue = new Date(matingMs + 50 * 86400000).toISOString().split('T')[0];

    try {
      await addBreeding({
        female_id: cleanDoe,
        male_id: cleanBuck,
        mating_date: matingDate,
        expected_birth: expectedBirth,
        gestation_days: 150,
        status: 'Active',
        conception_status: 'Pending',
        mating_method: matingType,
        notes: `Mated Group ${matingGroup}. Recorded by ${staffName}`,
      });

      // Task for Vet to perform ultrasound
      await addFarmTask({
        title: `Pregnancy Ultrasound Scan: #${cleanDoe}`,
        category: 'health',
        due_date: ultrasoundDue,
        urgency: 'high',
        description: `Mated to #${cleanBuck} on ${matingDate}. Ultrasound due at day 50 post-mating.`,
        tag: cleanDoe,
        is_completed: false,
        created_by: staffName,
      });

      showToast(`Mating recorded for #${cleanDoe} x #${cleanBuck}. Ultrasound queued for Vet.`, 'success');
      setMatingDoeTag('');
      setMatingBuckTag('');
      setActiveTab('today');
    } catch {
      showToast('Failed to record mating', 'error');
    }
  };

  // 6. Submit Record Delivery
  const handleSubmitDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveryDoeTag.trim()) {
      showToast('Enter Doe tag', 'error');
      return;
    }
    const cleanDoe = deliveryDoeTag.trim().toUpperCase();
    try {
      // Find matching breeding record
      const matchBreed = breeding.find(b => b.female_id.toUpperCase() === cleanDoe && b.status === 'Active');

      // Create each kid in KidGrowthRecords
      for (const kid of kidsList) {
        if (!kid.tag.trim()) continue;
        const cleanKidTag = kid.tag.trim().toUpperCase();
        await addKidGrowthRecord({
          kid_tag: cleanKidTag,
          gender: kid.gender,
          breed: 'Boer Cross',
          dob: deliveryDate,
          dam_tag: cleanDoe,
          sire_tag: matchBreed?.male_id || 'Herd Sire',
          birth_weight_kg: Number(kid.weight) || 3.0,
          status: kid.status === 'Alive' ? 'Nursing' : 'Sold',
          notes: `Born ${kid.status}. Delivery recorded by ${staffName}`,
        });
      }

      // Update Doe status to Lactating / Delivered
      const doeGoat = goats.find(g => g.tag_number.toUpperCase() === cleanDoe);
      if (doeGoat) {
        await updateGoat(doeGoat.id, { status: 'Active' });
      }

      await logActivity(
        `${staffName} recorded delivery for Doe #${cleanDoe}`,
        'Breeding',
        `${kidsList.filter(k => k.status === 'Alive').length} kids born alive. Nursery records initialized.`
      );

      showToast(`Delivery recorded for Doe #${cleanDoe}. Kids enrolled in Nursery.`, 'success');
      setDeliveryDoeTag('');
      setKidsList([{ tag: '', gender: 'Female', weight: 3.2, status: 'Alive' }]);
      setActiveTab('today');
    } catch {
      showToast('Failed to record delivery', 'error');
    }
  };

  // 7. Submit Kid Weight
  const handleSubmitKidWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weighKidTag.trim()) {
      showToast('Select a kid tag', 'error');
      return;
    }
    const cleanKid = weighKidTag.trim().toUpperCase();
    const kidRecord = kidGrowthRecords.find(k => k.kid_tag.toUpperCase() === cleanKid);
    if (!kidRecord) {
      showToast(`Kid #${cleanKid} not found in nursery`, 'error');
      return;
    }

    try {
      const birthWeight = kidRecord.birth_weight_kg || 3.0;
      const daysOld = Math.max(1, Math.floor((new Date(weighDate).getTime() - new Date(kidRecord.dob).getTime()) / 86400000));
      const adg = Math.round(((weighValue - birthWeight) / daysOld) * 1000);

      await updateKidGrowthRecord(kidRecord.id, {
        thirty_day_weight_kg: weighValue,
        adg_grams_per_day: adg,
      });

      // If ADG is sluggish or negative, notify the Vet!
      if (adg < 100) {
        await addFarmTask({
          title: `Low ADG Alert: Kid #${cleanKid} (${adg}g/d)`,
          category: 'health',
          due_date: todayStr,
          urgency: 'high',
          description: `Kid #${cleanKid} has below-target growth rate of ${adg}g/day (current weight: ${weighValue}kg). Check for parasites or milk deficit.`,
          tag: cleanKid,
          is_completed: false,
          created_by: staffName,
        });
      }

      await logActivity(
        `${staffName} weighed Kid #${cleanKid}: ${weighValue}kg`,
        'Breeding',
        `ADG: ${adg}g/day ${adg < 100 ? '(Flagged to Vet)' : '(Normal)'}`
      );

      showToast(`Logged weight for #${cleanKid}: ${weighValue}kg (${adg}g/d)`, 'success');
      setWeighKidTag('');
      setActiveTab('today');
    } catch {
      showToast('Failed to log weight', 'error');
    }
  };

  // 8. Submit Stock Usage (Issued)
  const handleSubmitStockUsage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockItemId) {
      showToast('Select inventory item', 'error');
      return;
    }

    try {
      if (stockType === 'feed') {
        const item = feeds.find(f => f.id === stockItemId);
        if (!item) return;
        const newQty = Math.max(0, item.quantity - stockAmount);
        await updateFeed(item.id, { quantity: newQty });
        await addStockMovement({
          item_id: item.id,
          item_name: item.name,
          inventory_category: 'Feeds & Supplements',
          movement_type: 'Issue',
          quantity: stockAmount,
          unit: item.unit,
          date: todayStr,
          handled_by: staffName,
          notes: stockPurpose || 'General herd ration',
        });
      } else if (stockType === 'input') {
        const item = farmInputs.find(i => i.id === stockItemId);
        if (!item) return;
        const newQty = Math.max(0, item.quantity - stockAmount);
        await updateFarmInput(item.id, { quantity: newQty });
        await addStockMovement({
          item_id: item.id,
          item_name: item.name,
          inventory_category: 'Farm Inputs',
          movement_type: 'Issue',
          quantity: stockAmount,
          unit: item.unit,
          date: todayStr,
          handled_by: staffName,
          notes: stockPurpose || 'Farm maintenance application',
        });
      }

      await logActivity(
        `${staffName} issued stock: ${stockAmount} units`,
        'Feed',
        `Purpose: ${stockPurpose || 'Daily chores'}`
      );

      showToast('Stock deducted and issue movement recorded', 'success');
      setStockItemId('');
      setActiveTab('today');
    } catch {
      showToast('Failed to deduct stock', 'error');
    }
  };

  // 9. Submit Fodder Harvest
  const handleSubmitFodderHarvest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!harvestFodderId && fodder.length > 0) {
      setHarvestFodderId(fodder[0].id);
    }
    const targetFodder = fodder.find(f => f.id === harvestFodderId) || fodder[0];
    if (!targetFodder) {
      showToast('No fodder profile found', 'error');
      return;
    }

    try {
      await harvestFodder(targetFodder.id, harvestKg, `Harvested from ${harvestPlot} by ${staffName}`);
      showToast(`Recorded ${harvestKg}kg harvest from ${harvestPlot}`, 'success');
      setActiveTab('today');
    } catch {
      showToast('Failed to log harvest', 'error');
    }
  };

  // 10. Submit Machine Report
  const handleSubmitMachineReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!machineId) {
      showToast('Select machine', 'error');
      return;
    }
    const mach = machinery.find(m => m.id === machineId);
    if (!mach) return;

    try {
      const newStatus = machineActionType === 'Fault' ? 'Requires Maintenance' : 'Operational';
      await updateMachinery(mach.id, {
        status: newStatus as any,
        notes: `${machineActionType} reported by ${staffName} on ${todayStr}: ${machineDesc}`,
      });

      await logActivity(
        `${staffName} logged machine report for ${mach.name}`,
        'General',
        `Type: ${machineActionType} • Status: ${newStatus} • Description: ${machineDesc}`
      );

      showToast(`Machine report recorded for ${mach.name}`, 'success');
      setMachineId('');
      setMachineDesc('');
      setMachinePhoto('');
      setActiveTab('today');
    } catch {
      showToast('Failed to update machinery', 'error');
    }
  };

  // 11. Submit Log Expense (Approval Queue)
  const handleSubmitExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (expenseAmount <= 0) {
      showToast('Enter valid expense amount', 'error');
      return;
    }

    try {
      await addExpense({
        category: expenseCat,
        title: expenseTitle || `${expenseCat} purchase by staff`,
        amount: Number(expenseAmount),
        date: todayStr,
        submitted_by: staffName,
        approval_status: 'Pending',
        receipt_photo: expensePhoto || undefined,
        notes: `Submitted by Staff ${staffName} for owner approval queue.`,
      });

      await logActivity(
        `${staffName} submitted expense for approval: ${currency} ${expenseAmount}`,
        'General',
        `Category: ${expenseCat} • Awaiting Owner Review`
      );

      showToast('Expense sent to Owner approval queue', 'success');
      setExpenseAmount(0);
      setExpenseTitle('');
      setExpensePhoto('');
      setActiveTab('today');
    } catch {
      showToast('Failed to submit expense', 'error');
    }
  };

  // 12. Release Sold Goat
  const handleSubmitReleaseSold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!soldGoatTag.trim()) {
      showToast('Enter goat tag', 'error');
      return;
    }
    const cleanTag = soldGoatTag.trim().toUpperCase();
    const goat = goats.find(g => g.tag_number.toUpperCase() === cleanTag);
    if (!goat) {
      showToast(`Goat #${cleanTag} not found`, 'error');
      return;
    }

    try {
      await updateGoat(goat.id, {
        status: 'Sold',
        notes: `Handed over to buyer ${buyerName} on ${todayStr} by ${staffName}`,
      });

      await logActivity(
        `${staffName} released sold goat #${cleanTag}`,
        'General',
        `Buyer Handover: ${buyerName || 'Client'} • Status set to Collected`
      );

      showToast(`Goat #${cleanTag} released and marked Collected`, 'success');
      setSoldGoatTag('');
      setBuyerName('');
      setActiveTab('today');
    } catch {
      showToast('Failed to release goat', 'error');
    }
  };

  // -------------------------------------------------------------
  // 4. ALERTS DATA
  // -------------------------------------------------------------
  const alertsList = useMemo(() => {
    const list: Array<{ id: string; title: string; category: string; urgency: 'high' | 'normal'; desc: string; date: string }> = [];

    // Low stock alerts
    feeds.forEach(f => {
      if (f.quantity <= (f.min_threshold || 10)) {
        list.push({
          id: `low-feed-${f.id}`,
          title: `Low Feed Stock: ${f.name}`,
          category: 'Stock',
          urgency: 'high',
          desc: `Current quantity: ${f.quantity} ${f.unit} (Threshold: ${f.min_threshold || 10})`,
          date: todayStr,
        });
      }
    });

    // Vet tasks or follow-ups
    farmTasks.filter(t => !t.is_completed && t.urgency === 'urgent').forEach(t => {
      list.push({
        id: `urgent-task-${t.id}`,
        title: t.title,
        category: 'Task',
        urgency: 'high',
        desc: t.description || 'Action required immediately by field personnel.',
        date: t.due_date,
      });
    });

    return list;
  }, [feeds, farmTasks, todayStr]);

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
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
              LF
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                <span className="font-semibold text-stone-900 dark:text-stone-100">{farmName || 'Lula Farm'}</span>
                <span>/</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">Farm Staff</span>
              </div>
              <p className="text-sm font-bold text-stone-800 dark:text-stone-100 truncate">
                {staffName}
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
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            <span>Today ({staffTasks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('goats');
              setSelectedGoatProfile(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'goats'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <Search className="w-4 h-4" />
            <span>Goats Directory</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('record')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'record'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record Operation</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('alerts')}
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

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 py-5">
        {/* ========================================================= */}
        {/* PAGE 1: TODAY (Task list + Quarantine Routines) */}
        {/* ========================================================= */}
        {activeTab === 'today' && (
          <div className="space-y-4">
            {/* Sub-tab segmented control */}
            <div className="flex items-center gap-1.5 p-1 bg-stone-200/70 dark:bg-stone-800 rounded-xl max-w-sm">
              <button
                type="button"
                onClick={() => setTodaySubTab('tasks')}
                className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                  todaySubTab === 'tasks'
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                Daily Tasks ({staffTasks.length})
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
                Quarantine Routines ({quarantineGoats.length})
              </button>
            </div>

            {todaySubTab === 'tasks' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-stone-500">
                  <span>{staffTasks.length} pending operations</span>
                  <span>{completedTodayTasks.length} completed</span>
                </div>

                {staffTasks.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
                    <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                    <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">All Daily Tasks Completed</p>
                    <p className="text-xs text-stone-500 mt-0.5">Great job! No pending shift chores remaining.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {staffTasks.map(task => (
                      <div
                        key={task.id}
                        className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                              {task.category}
                            </span>
                            {task.tag && (
                              <span className="text-[11px] font-mono text-stone-500">#{task.tag}</span>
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

                        <button
                          type="button"
                          onClick={() => handleMarkTaskDone(task.id, task.title)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold shrink-0 transition-colors cursor-pointer flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" />
                          <span>Mark Done</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              /* Quarantine Routines for Staff (Day 1 Deworming, Day 21 Hoof Trim) */
              <div className="space-y-3">
                {quarantineGoats.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800">
                    <ShieldCheck className="w-10 h-10 text-emerald-600 mx-auto mb-2" />
                    <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">No Goats in Quarantine</p>
                    <p className="text-xs text-stone-500 mt-0.5">All animals cleared to main pens.</p>
                  </div>
                ) : (
                  quarantineGoats.map(goat => {
                    const routines = goat.quarantine_routines || [];
                    const day1 = routines.find(r => r.dayOffset === 1 || r.name.toLowerCase().includes('deworm'));
                    const day21 = routines.find(r => r.dayOffset === 21 || r.name.toLowerCase().includes('hoof'));
                    const completedCount = routines.filter(r => r.completed).length;

                    return (
                      <div
                        key={goat.id}
                        className="p-4 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                              Goat #{goat.tag_number}
                            </span>
                            <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                              {goat.name || goat.breed} · Group {goat.group || 'Quarantine'}
                            </p>
                          </div>
                          <div className="text-right text-xs text-stone-500">
                            Progress: {completedCount} of {routines.length || 6}
                          </div>
                        </div>

                        {/* Staff Responsibilities */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-stone-100 dark:border-stone-800">
                          {/* Day 1: Deworming */}
                          <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-bold text-stone-800 dark:text-stone-200">Day 1 Deworming</p>
                              <p className="text-[11px] text-stone-500">Intake broad-spectrum anthelmintic</p>
                            </div>
                            {day1?.completed ? (
                              <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Done
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleCompleteStaffRoutine(goat.tag_number, day1?.id || 'day-1', 'Day 1 Deworming')}
                                className="px-2.5 py-1 text-xs font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer"
                              >
                                Complete
                              </button>
                            )}
                          </div>

                          {/* Day 21: Hoof Trimming */}
                          <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 flex items-center justify-between">
                            <div>
                              <p className="text-xs font-bold text-stone-800 dark:text-stone-200">Day 21 Hoof Trim & Skin</p>
                              <p className="text-[11px] text-stone-500">Foot inspection & coat parasite dip</p>
                            </div>
                            {day21?.completed ? (
                              <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> Done
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleCompleteStaffRoutine(goat.tag_number, day21?.id || 'day-21', 'Day 21 Hoof Trim')}
                                className="px-2.5 py-1 text-xs font-bold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 cursor-pointer"
                              >
                                Complete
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
        {/* PAGE 2: GOATS (List & Profile - View only, No Price) */}
        {/* ========================================================= */}
        {activeTab === 'goats' && (
          <div className="space-y-3">
            {selectedGoatProfile ? (
              /* Single Goat Profile (Price Blind) */
              <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 shadow-2xs space-y-4">
                <button
                  type="button"
                  onClick={() => setSelectedGoatProfile(null)}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 cursor-pointer"
                >
                  ← Back to Herd Roster
                </button>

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
                  <div className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 self-start">
                    Status: {selectedGoatProfile.status || 'Active'}
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60">
                    <span className="text-stone-400 block">Weight</span>
                    <strong className="text-sm text-stone-800 dark:text-stone-200">
                      {selectedGoatProfile.weight_kg ? `${selectedGoatProfile.weight_kg} kg` : 'Not recorded'}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60">
                    <span className="text-stone-400 block">Mother Tag (Dam)</span>
                    <strong className="text-sm text-stone-800 dark:text-stone-200">
                      {selectedGoatProfile.dam_tag || 'Unknown'}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60">
                    <span className="text-stone-400 block">Father Tag (Sire)</span>
                    <strong className="text-sm text-stone-800 dark:text-stone-200">
                      {selectedGoatProfile.sire_tag || 'Unknown'}
                    </strong>
                  </div>
                </div>

                <div className="p-3 bg-stone-50 dark:bg-stone-800/50 rounded-xl text-xs text-stone-500">
                  Read-only staff terminal. Confidential financial valuations and sale prices are protected.
                </div>
              </div>
            ) : (
              /* Herd Search & List */
              <div className="space-y-3">
                {/* Search Bar + Group Filter */}
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Find goat by tag # (e.g. 110), name or breed..."
                      value={goatSearchQuery}
                      onChange={e => setGoatSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
                    />
                  </div>

                  {/* Group Filter Buttons */}
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
                    {(['ALL', 'A', 'B', 'C', 'D'] as const).map(grp => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setSelectedGroupFilter(grp)}
                        className={`px-3 py-1 rounded-lg font-bold transition-colors cursor-pointer shrink-0 ${
                          selectedGroupFilter === grp
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-400 border border-stone-200 dark:border-stone-800'
                        }`}
                      >
                        {grp === 'ALL' ? 'All Groups' : `Group ${grp}`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="text-xs text-stone-500">{filteredGoats.length} animals found</div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                  {filteredGoats.map(goat => (
                    <div
                      key={goat.id}
                      onClick={() => setSelectedGoatProfile(goat)}
                      className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs hover:border-emerald-500 cursor-pointer transition-all flex items-center justify-between"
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
        {/* PAGE 3: RECORD (12 Tailored Sub-pages) */}
        {/* ========================================================= */}
        {activeTab === 'record' && (
          <div className="space-y-4">
            {/* Record Action Selector Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              {[
                { id: 'sick', label: 'Report Sick' },
                { id: 'death', label: 'Report Death' },
                { id: 'flushing', label: 'Doe Flushing' },
                { id: 'buck', label: 'Buck Prep' },
                { id: 'mating', label: 'Log Mating' },
                { id: 'delivery', label: 'Record Birth' },
                { id: 'weigh', label: 'Weigh Kids' },
                { id: 'stock', label: 'Use Stock' },
                { id: 'harvest', label: 'Fodder Cut' },
                { id: 'machine', label: 'Machinery' },
                { id: 'expense', label: 'Log Expense' },
                { id: 'sold', label: 'Handover Sold' },
              ].map(action => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => setActiveRecordAction(action.id as RecordSubAction)}
                  className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    activeRecordAction === action.id
                      ? 'bg-emerald-600 text-white shadow-2xs'
                      : 'bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-800'
                  }`}
                >
                  {action.label}
                </button>
              ))}
            </div>

            {/* FORM CONTAINERS */}
            <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 shadow-2xs">
              {/* 1. REPORT SICK GOAT */}
              {activeRecordAction === 'sick' && (
                <form onSubmit={handleSubmitSickReport} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Report Sick Goat & Triage
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Goat Tag # *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GT-110"
                      value={sickTag}
                      onChange={e => setSickTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">
                      Symptoms Observed
                    </label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {['Coughing', 'Diarrhea', 'Limping', 'High Fever', 'Off Feed', 'Nasal Discharge', 'Pale Mucosa'].map(sym => (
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
                      placeholder="Other symptoms..."
                      value={sickCustomSymptoms}
                      onChange={e => setSickCustomSymptoms(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs mt-2"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Duration</label>
                      <input
                        type="text"
                        value={sickDuration}
                        onChange={e => setSickDuration(e.target.value)}
                        placeholder="e.g. 2 days"
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Photo Reference</label>
                      <input
                        type="text"
                        value={sickPhoto}
                        onChange={e => setSickPhoto(e.target.value)}
                        placeholder="Image URL or photo description"
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Notes / Pen Location</label>
                    <textarea
                      rows={2}
                      value={sickNotes}
                      onChange={e => setSickNotes(e.target.value)}
                      placeholder="Pen 2, isolated in corner..."
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Flag as Observation & Alert Veterinarian
                  </button>
                </form>
              )}

              {/* 2. REPORT DEATH */}
              {activeRecordAction === 'death' && (
                <form onSubmit={handleSubmitDeathReport} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Report Goat Mortality Sighting (Two-Man Verification)
                  </h3>
                  <p className="text-xs text-stone-500">
                    Animal will be flagged &ldquo;Awaiting Vet&rdquo; and blocked from mating/sales, but still counted until the Vet certifies cause of death.
                  </p>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Goat Tag # *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GT-110"
                      value={deathTag}
                      onChange={e => setDeathTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Where Found *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. West Grazing Paddock 3"
                        value={deathLocation}
                        onChange={e => setDeathLocation(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Date Found</label>
                      <input
                        type="date"
                        value={deathDate}
                        onChange={e => setDeathDate(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Observations / Signs</label>
                    <textarea
                      rows={2}
                      value={deathObservations}
                      onChange={e => setDeathObservations(e.target.value)}
                      placeholder="Rigidity, swollen rumen, predator bite marks..."
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Flag Awaiting Vet Confirmation
                  </button>
                </form>
              )}

              {/* 3. DOE FLUSHING */}
              {activeRecordAction === 'flushing' && (
                <form onSubmit={handleSubmitFlushing} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Enroll Doe in Pre-Breeding Flushing
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Doe Tag # *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GT-045"
                      value={flushDoeTag}
                      onChange={e => setFlushDoeTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Feeding Program</label>
                    <input
                      type="text"
                      value={flushDiet}
                      onChange={e => setFlushDiet(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Save Flushing Program
                  </button>
                </form>
              )}

              {/* 4. BUCK CONDITIONING */}
              {activeRecordAction === 'buck' && (
                <form onSubmit={handleSubmitBuckConditioning} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Add Buck to Pre-Breeding Conditioning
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
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Conditioning Ration</label>
                    <input
                      type="text"
                      value={buckFeed}
                      onChange={e => setBuckFeed(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Start Conditioning & Queue Vet Exam
                  </button>
                </form>
              )}

              {/* 5. LOG MATING */}
              {activeRecordAction === 'mating' && (
                <form onSubmit={handleSubmitMating} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Log Breeding Event
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Doe Tag # *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. GT-045"
                        value={matingDoeTag}
                        onChange={e => setMatingDoeTag(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Buck Tag # *</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. GT-B01"
                        value={matingBuckTag}
                        onChange={e => setMatingBuckTag(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Mating Date</label>
                      <input
                        type="date"
                        value={matingDate}
                        onChange={e => setMatingDate(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Group (A to D)</label>
                      <select
                        value={matingGroup}
                        onChange={e => setMatingGroup(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                      >
                        <option value="A">Group A</option>
                        <option value="B">Group B</option>
                        <option value="C">Group C</option>
                        <option value="D">Group D</option>
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Log Mating & Schedule Vet Ultrasound
                  </button>
                </form>
              )}

              {/* 6. RECORD DELIVERY */}
              {activeRecordAction === 'delivery' && (
                <form onSubmit={handleSubmitDelivery} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Record Kid Delivery & Nursery Enrollment
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Doe Tag # *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GT-045"
                      value={deliveryDoeTag}
                      onChange={e => setDeliveryDoeTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold text-stone-700 dark:text-stone-300">Kids Born</label>
                      <button
                        type="button"
                        onClick={() =>
                          setKidsList(prev => [...prev, { tag: '', gender: 'Female', weight: 3.0, status: 'Alive' }])
                        }
                        className="text-xs font-bold text-emerald-600 cursor-pointer"
                      >
                        + Add Kid (Twin/Triplet)
                      </button>
                    </div>

                    {kidsList.map((k, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-stone-50 dark:bg-stone-800/60 grid grid-cols-4 gap-2 text-xs">
                        <input
                          type="text"
                          required
                          placeholder={`Kid #${idx + 1} Tag`}
                          value={k.tag}
                          onChange={e => {
                            const val = e.target.value;
                            setKidsList(prev => prev.map((item, i) => (i === idx ? { ...item, tag: val } : item)));
                          }}
                          className="px-2 py-1.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-xs"
                        />
                        <select
                          value={k.gender}
                          onChange={e => {
                            const val = e.target.value as any;
                            setKidsList(prev => prev.map((item, i) => (i === idx ? { ...item, gender: val } : item)));
                          }}
                          className="px-2 py-1.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-xs cursor-pointer"
                        >
                          <option value="Female">Female</option>
                          <option value="Male">Male</option>
                        </select>
                        <input
                          type="number"
                          step="0.1"
                          placeholder="Wt (kg)"
                          value={k.weight}
                          onChange={e => {
                            const val = parseFloat(e.target.value);
                            setKidsList(prev => prev.map((item, i) => (i === idx ? { ...item, weight: val } : item)));
                          }}
                          className="px-2 py-1.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-xs"
                        />
                        <select
                          value={k.status}
                          onChange={e => {
                            const val = e.target.value as any;
                            setKidsList(prev => prev.map((item, i) => (i === idx ? { ...item, status: val } : item)));
                          }}
                          className="px-2 py-1.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-xs cursor-pointer"
                        >
                          <option value="Alive">Alive</option>
                          <option value="Stillborn">Stillborn</option>
                        </select>
                      </div>
                    ))}
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Record Delivery & Initialize Nursery
                  </button>
                </form>
              )}

              {/* 7. WEIGH KIDS */}
              {activeRecordAction === 'weigh' && (
                <form onSubmit={handleSubmitKidWeight} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Weekly Nursing Kid Weighing
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Kid Tag # *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. KD-101"
                      value={weighKidTag}
                      onChange={e => setWeighKidTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Current Weight (kg)</label>
                      <input
                        type="number"
                        step="0.1"
                        required
                        value={weighValue}
                        onChange={e => setWeighValue(parseFloat(e.target.value))}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Weighing Date</label>
                      <input
                        type="date"
                        value={weighDate}
                        onChange={e => setWeighDate(e.target.value)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Log Weight & Calculate ADG
                  </button>
                </form>
              )}

              {/* 8. USE STOCK */}
              {activeRecordAction === 'stock' && (
                <form onSubmit={handleSubmitStockUsage} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Issue Inventory Stock
                  </h3>
                  <div className="flex items-center gap-2">
                    {(['feed', 'input'] as const).map(t => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setStockType(t);
                          setStockItemId('');
                        }}
                        className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold cursor-pointer ${
                          stockType === t
                            ? 'bg-emerald-600 text-white'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {t === 'feed' ? 'Feeds & Nutrition' : 'Farm Inputs'}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Item *</label>
                    <select
                      required
                      value={stockItemId}
                      onChange={e => setStockItemId(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                    >
                      <option value="">Select Stock Item...</option>
                      {stockType === 'feed' &&
                        feeds.map(f => (
                          <option key={f.id} value={f.id}>
                            {f.name} ({f.quantity} {f.unit} available)
                          </option>
                        ))}
                      {stockType === 'input' &&
                        farmInputs.map(i => (
                          <option key={i.id} value={i.id}>
                            {i.name} ({i.quantity} {i.unit} available)
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Quantity Issued</label>
                      <input
                        type="number"
                        step="0.5"
                        required
                        value={stockAmount}
                        onChange={e => setStockAmount(parseFloat(e.target.value))}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Target Pen / Purpose</label>
                      <input
                        type="text"
                        placeholder="e.g. Milking does ration"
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
                    Deduct Stock & Record Movement
                  </button>
                </form>
              )}

              {/* 9. FODDER HARVEST */}
              {activeRecordAction === 'harvest' && (
                <form onSubmit={handleSubmitFodderHarvest} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Record Fodder Plot Harvest
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Field / Plot Source *</label>
                    <input
                      type="text"
                      required
                      value={harvestPlot}
                      onChange={e => setHarvestPlot(e.target.value)}
                      placeholder="e.g. Field 1 (Super Napier)"
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Harvested (kg) *</label>
                    <input
                      type="number"
                      step="1"
                      required
                      value={harvestKg}
                      onChange={e => setHarvestKg(parseFloat(e.target.value))}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Update Fodder Stock
                  </button>
                </form>
              )}

              {/* 10. MACHINERY */}
              {activeRecordAction === 'machine' && (
                <form onSubmit={handleSubmitMachineReport} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Report Machine Fault or Service
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Equipment *</label>
                    <select
                      required
                      value={machineId}
                      onChange={e => setMachineId(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                    >
                      <option value="">Select Equipment...</option>
                      {machinery.map(m => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMachineActionType('Fault')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${
                        machineActionType === 'Fault' ? 'bg-rose-600 text-white' : 'bg-stone-100 dark:bg-stone-800'
                      }`}
                    >
                      Report Breakdown / Fault
                    </button>
                    <button
                      type="button"
                      onClick={() => setMachineActionType('Service')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${
                        machineActionType === 'Service' ? 'bg-emerald-600 text-white' : 'bg-stone-100 dark:bg-stone-800'
                      }`}
                    >
                      Service Completed
                    </button>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Details</label>
                    <textarea
                      rows={2}
                      value={machineDesc}
                      onChange={e => setMachineDesc(e.target.value)}
                      placeholder="Blade blunt, oil leak, belts replaced..."
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Submit Equipment Log
                  </button>
                </form>
              )}

              {/* 11. LOG EXPENSE */}
              {activeRecordAction === 'expense' && (
                <form onSubmit={handleSubmitExpense} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Submit Farm Expense (Approval Queue)
                  </h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Category</label>
                      <select
                        value={expenseCat}
                        onChange={e => setExpenseCat(e.target.value as any)}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs cursor-pointer"
                      >
                        <option value="Feed">Feed & Minerals</option>
                        <option value="Vet">Vet & Medical</option>
                        <option value="Equipment">Tools & Hardware</option>
                        <option value="Labor">Casual Labor</option>
                        <option value="Other">Other Expenses</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Amount ({currency}) *</label>
                      <input
                        type="number"
                        required
                        value={expenseAmount}
                        onChange={e => setExpenseAmount(parseFloat(e.target.value))}
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Purpose / Item</label>
                    <input
                      type="text"
                      placeholder="e.g. Salt blocks for Pen 2"
                      value={expenseTitle}
                      onChange={e => setExpenseTitle(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Submit to Owner for Approval
                  </button>
                </form>
              )}

              {/* 12. RELEASE SOLD GOAT */}
              {activeRecordAction === 'sold' && (
                <form onSubmit={handleSubmitReleaseSold} className="space-y-3.5 max-w-xl">
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Handover Sold Goat to Buyer
                  </h3>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Goat Tag # *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. GT-088"
                      value={soldGoatTag}
                      onChange={e => setSoldGoatTag(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1">Buyer / Driver Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="Name of person receiving the animal"
                      value={buyerName}
                      onChange={e => setBuyerName(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-2xs transition-colors cursor-pointer"
                  >
                    Confirm Handover & Mark Collected
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* PAGE 4: ALERTS (Read-only list, mark as read) */}
        {/* ========================================================= */}
        {activeTab === 'alerts' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-stone-500">
              <span>{activeAlerts.length} active notices</span>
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
                <p className="text-xs text-stone-500 mt-0.5">All stock and tasks are up to date.</p>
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
            activeTab === 'today' ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-500'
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
            activeTab === 'goats' ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-500'
          }`}
        >
          <Search className="w-5 h-5" />
          <span>Goats</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('record')}
          className={`flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'record' ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-500'
          }`}
        >
          <PlusCircle className="w-5 h-5" />
          <span>Record</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('alerts')}
          className={`relative flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
            activeTab === 'alerts' ? 'text-emerald-600 dark:text-emerald-400' : 'text-stone-500'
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
