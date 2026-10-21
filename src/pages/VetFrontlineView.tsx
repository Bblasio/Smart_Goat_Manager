import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import {
  GoatRecord,
} from '../types';
import {
  Stethoscope,
  CalendarCheck,
  Search,
  PlusCircle,
  Bell,
  CheckCircle2,
  Clock,
  HeartPulse,
  Sparkles,
  ShieldAlert,
  Check,
  ChevronRight,
  LogOut,
  Skull,
  Syringe,
  GitMerge,
  ArrowLeft,
  AlertCircle,
  AlertTriangle,
} from 'lucide-react';
import { formatGoatAge } from '../utils/dateHelper';
import { HealthCareView } from './HealthCareView';
import { BreedingEstimatorView } from './BreedingEstimatorView';

export const VetFrontlineView: React.FC = () => {
  const {
    farmName,
    activeStaffUser,
    activeRole,
    setActiveRole,
    logout,
    goats,
    farmTasks,
    toggleTaskDone,
    medications,
    updateQuarantineRoutine,
    activities,
    vaccinationEvents,
  } = useFarm();

  const { showToast } = useToast();

  // 4 Core Main Navigation Pages matching Staff frontline
  type VetTab = 'tasks' | 'goats' | 'record' | 'alerts';
  const [activeTab, setActiveTab] = useState<VetTab>('tasks');

  // Sub-pages in "Tasks": Pending vs Recent
  const [taskTab, setTaskTab] = useState<'pending' | 'recent'>('pending');

  // Sub-page in "Goats": selected goat profile for clinical inspection
  const [selectedGoatProfile, setSelectedGoatProfile] = useState<GoatRecord | null>(null);
  const [goatSearchQuery, setGoatSearchQuery] = useState('');

  // 5 Vertical Record Action Pages
  type VetRecordAction = 'health' | 'ultrasound' | 'death' | 'vaccination' | 'buck_check';
  const [activeRecordAction, setActiveRecordAction] = useState<VetRecordAction | null>(null);

  const vetName = activeStaffUser?.full_name || 'Veterinary Officer';
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // -------------------------------------------------------------
  // 1. TASKS: Due Activities (Quarantine, Vaccinations, Clinical Cases)
  // -------------------------------------------------------------

  // Quarantine Goats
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

  // Animals Flagged or Reported by Staff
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

  const pendingDueCount = useMemo(() => {
    const qCount = quarantineGoats.length > 0 ? 1 : 0;
    return qCount + scheduledVaccinations.length + flaggedClinicalGoats.length;
  }, [quarantineGoats, scheduledVaccinations, flaggedClinicalGoats]);

  // Personal Vet Activities (Max 20)
  const myRecentVetActivities = useMemo(() => {
    const currentId = activeStaffUser?.id;
    const currentName = (activeStaffUser?.full_name || vetName || '').toLowerCase().trim();
    const currentUsername = (activeStaffUser?.username || '').toLowerCase().trim();

    const userActivities = (activities || []).filter(act => {
      if (currentId && act.user_id && act.user_id === currentId) return true;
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

    const deduped: typeof userActivities = [];
    for (const item of sorted) {
      const itemActionNorm = item.action ? item.action.toLowerCase() : '';
      const itemTime = new Date(item.timestamp).getTime();
      const isDuplicate = deduped.some(existing => {
        const existingTime = new Date(existing.timestamp).getTime();
        if (Math.abs(itemTime - existingTime) > 10000) return false;
        const existingActionNorm = existing.action ? existing.action.toLowerCase() : '';
        if (itemActionNorm === existingActionNorm) return true;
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
  // 2. GOATS: Full Herd List (Clean, Searchable, No Category Filter Pills)
  // -------------------------------------------------------------
  const allHerdGoats = useMemo(() => {
    return goats.filter(g => g.status !== 'Sold' && g.status !== 'Dead' && g.status !== 'Deceased');
  }, [goats]);

  const filteredHerdGoats = useMemo(() => {
    const q = goatSearchQuery.trim().toLowerCase();
    if (!q) return allHerdGoats;
    return allHerdGoats.filter(
      g =>
        g.tag_number.toLowerCase().includes(q) ||
        (g.name && g.name.toLowerCase().includes(q)) ||
        (g.breed && g.breed.toLowerCase().includes(q)) ||
        (g.group && g.group.toLowerCase().includes(q)) ||
        (g.status && g.status.toLowerCase().includes(q))
    );
  }, [allHerdGoats, goatSearchQuery]);

  // -------------------------------------------------------------
  // 3. RECORD: 5 Actions Menu (Takes vet to module pages)
  // -------------------------------------------------------------
  const RECORD_ACTION_MENU: {
    id: VetRecordAction;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    {
      id: 'health',
      label: 'Log Health Event',
      icon: Stethoscope,
    },
    {
      id: 'ultrasound',
      label: 'Pregnancy Ultrasound',
      icon: GitMerge,
    },
    {
      id: 'death',
      label: 'Mortality Records & Verification',
      icon: Skull,
    },
    {
      id: 'vaccination',
      label: 'Administer Vaccination',
      icon: Syringe,
    },
    {
      id: 'buck_check',
      label: 'Buck Breeding Check (BSE)',
      icon: Sparkles,
    },
  ];

  // -------------------------------------------------------------
  // 4. ALERTS DATA (Strictly: Death notification count only without tag, Expired drugs, Low medical inventory)
  // -------------------------------------------------------------
  const goatsAwaitingVetDeath = useMemo(() => {
    return goats.filter(g => g.status === 'Awaiting Vet' || g.awaiting_vet_confirmation);
  }, [goats]);

  const alertsList = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      category: 'Mortality' | 'Pharmacy' | 'Medical Store';
      urgency: 'high' | 'normal';
      desc: string;
      date: string;
      actionLabel?: string;
      onAction?: () => void;
    }> = [];

    // 1. Death notification: strictly just indicating "1 death" (or "X deaths"), NO tag number
    if (goatsAwaitingVetDeath.length > 0) {
      const count = goatsAwaitingVetDeath.length;
      list.push({
        id: 'vet-alert-death',
        title: `${count} ${count === 1 ? 'death' : 'deaths'}`,
        category: 'Mortality',
        urgency: 'high',
        desc: `${count} ${count === 1 ? 'death' : 'deaths'} reported by staff awaiting clinical verification and cause of death entry.`,
        date: todayStr,
        actionLabel: 'Verify Cause of Death',
        onAction: () => {
          setActiveRecordAction('death');
          setActiveTab('record');
        },
      });
    }

    // 2. Expired drugs notification
    medications.forEach(m => {
      if (m.expiry_date) {
        const expTime = new Date(m.expiry_date).getTime();
        const diffDays = Math.round((expTime - Date.now()) / 86400000);
        if (diffDays <= 0) {
          list.push({
            id: `exp-drug-${m.id}`,
            title: `Expired Drug: ${m.name}`,
            category: 'Pharmacy',
            urgency: 'high',
            desc: `Batch #${m.batch_number || 'N/A'} expired on ${m.expiry_date}. Quarantined from clinical administration.`,
            date: m.expiry_date,
            actionLabel: 'View Pharmacy',
            onAction: () => {
              setActiveRecordAction('health');
              setActiveTab('record');
            },
          });
        }
      }
    });

    // 3. Low medical inventory on the store
    medications.forEach(m => {
      const threshold = m.min_threshold ?? 2;
      if (m.quantity <= threshold) {
        list.push({
          id: `low-stock-${m.id}`,
          title: `Low Medical Store Stock: ${m.name}`,
          category: 'Medical Store',
          urgency: m.quantity === 0 ? 'high' : 'normal',
          desc: `Current store stock: ${m.quantity} ${m.unit || 'units'} left (Minimum threshold: ${threshold} ${m.unit || 'units'}). Restock needed.`,
          date: todayStr,
          actionLabel: 'Check Store',
          onAction: () => {
            setActiveRecordAction('health');
            setActiveTab('record');
          },
        });
      }
    });

    return list;
  }, [goatsAwaitingVetDeath, medications, todayStr]);

  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);
  const activeAlerts = useMemo(() => {
    return alertsList.filter(a => !dismissedAlerts.includes(a.id));
  }, [alertsList, dismissedAlerts]);

  // Dynamic container width: wider when viewing complex page modules (Mortality, Vaccination, Breeding)
  const isViewingModulePage = activeTab === 'record' && activeRecordAction !== null;

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-stone-950 text-stone-900 dark:text-stone-100 pb-20 sm:pb-8 font-sans">
      {/* Top Frontline Header */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#181a19]/95 backdrop-blur-md border-b border-stone-200 dark:border-stone-800">
        <div className={isViewingModulePage ? 'w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-3 flex items-center justify-between' : 'w-full max-w-2xl lg:max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between'}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-xs shrink-0">
              <Stethoscope className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                <span className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                  {farmName || 'Lula Farm'}
                </span>
                <span>/</span>
                <span className="text-blue-700 dark:text-blue-400 font-medium">Vet Portal</span>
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

        {/* Desktop / Tablet Nav Switcher (4 Pages: Tasks, Goats, Record, Alerts) */}
        <div className={isViewingModulePage ? 'w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pb-2.5 hidden sm:flex items-center gap-2 overflow-x-auto' : 'w-full max-w-2xl lg:max-w-3xl mx-auto px-4 sm:px-6 pb-2.5 hidden sm:flex items-center gap-2 overflow-x-auto'}>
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
            <span>Goats ({allHerdGoats.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('record');
              setActiveRecordAction(null);
            }}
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
            <Bell className="w-4 h-4" />
            <span>Alerts ({activeAlerts.length})</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className={isViewingModulePage ? 'w-full max-w-7xl mx-auto px-2 sm:px-4 md:px-6 lg:px-8 py-4 sm:py-6' : 'w-full max-w-2xl lg:max-w-3xl mx-auto px-4 sm:px-6 py-5'}>
        {/* ========================================================= */}
        {/* PAGE 1: TASKS (Pending vs Recent) */}
        {/* ========================================================= */}
        {activeTab === 'tasks' && (
          <div className="space-y-4">
            {/* Segmented control: Pending vs Recent */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 p-1 bg-stone-200/70 dark:bg-stone-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setTaskTab('pending')}
                  className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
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
                  className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    taskTab === 'recent'
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-2xs'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  Recent ({myRecentVetActivities.length})
                </button>
              </div>

              <span className="text-xs text-stone-500 hidden sm:inline">
                {taskTab === 'pending' ? 'Clinical due operations' : 'Personal clinical actions log'}
              </span>
            </div>

            {taskTab === 'pending' ? (
              <div className="space-y-4">
                {/* 1. QUARANTINE BOX: Simplified to count and link - NO TAG NUMBERS */}
                <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold shadow-xs shrink-0">
                        <ShieldAlert className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                          {quarantineGoats.length} {quarantineGoats.length === 1 ? 'animal' : 'animals'} under quarantine
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-amber-200/70 dark:border-amber-800/60 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setGoatSearchQuery('quarantine');
                        setActiveTab('goats');
                        setSelectedGoatProfile(null);
                      }}
                      className="text-xs font-bold text-amber-800 dark:text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>View Quarantine Animals ({quarantineGoats.length})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 2. OWNER-SCHEDULED VACCINATIONS */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400 font-bold text-xs uppercase tracking-wider">
                      <Syringe className="w-4 h-4" />
                      <span>Owner-Scheduled Vaccinations ({scheduledVaccinations.length})</span>
                    </div>
                  </div>

                  {scheduledVaccinations.length === 0 ? (
                    <div className="p-4 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 text-center text-xs text-stone-500">
                      No upcoming vaccinations scheduled by owner.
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
                              Target: <strong>{v.target}</strong> ({v.animalCount} head) • Due: <strong>{v.date}</strong>
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setActiveRecordAction('vaccination');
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

                {/* 3. ANIMALS FLAGGED BY STAFF */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                      <HeartPulse className="w-4 h-4" />
                      <span>Staff Sick Reports &amp; Flags ({flaggedClinicalGoats.length})</span>
                    </div>
                  </div>

                  {flaggedClinicalGoats.length === 0 ? (
                    <div className="p-4 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-800 text-center text-xs text-stone-500">
                      No staff clinical reports pending.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {flaggedClinicalGoats.map(g => {
                        const st = (g.status || '').toLowerCase();
                        const isCrit = st === 'critical' || g.awaiting_vet_confirmation;
                        const isDeathReport = g.status === 'Awaiting Vet' || g.awaiting_vet_confirmation;

                        return (
                          <div
                            key={g.id}
                            className={`p-3.5 bg-white dark:bg-stone-900 rounded-2xl border shadow-2xs flex items-center justify-between gap-3 ${
                              isCrit
                                ? 'border-rose-300 dark:border-rose-800'
                                : 'border-stone-200 dark:border-stone-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-stone-900 dark:text-stone-100 font-mono">
                                  #{g.tag_number}
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                                    isCrit
                                      ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                      : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  {g.status}
                                </span>
                                {g.name && (
                                  <span className="text-xs text-stone-500">({g.name})</span>
                                )}
                              </div>
                              <p className="text-xs text-stone-500 mt-0.5">
                                {g.breed} · Group {g.group || 'A'}
                                {g.notes ? ` · ${g.notes}` : ''}
                                {g.death_sighting_notes ? ` · Sighting: ${g.death_sighting_notes}` : ''}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                if (isDeathReport) {
                                  setActiveRecordAction('death');
                                } else {
                                  setActiveRecordAction('health');
                                }
                                setActiveTab('record');
                              }}
                              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                            >
                              {isDeathReport ? 'Verify Death' : 'Examine'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* TAB: RECENT (Personal Vet Activities) */
              <div className="space-y-3">
                {myRecentVetActivities.length === 0 ? (
                  <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 space-y-2">
                    <Clock className="w-8 h-8 text-stone-400 mx-auto mb-1" />
                    <p className="font-bold text-stone-800 dark:text-stone-200 text-sm">
                      No Clinical Activities Recorded Yet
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
                          timeStr = isToday
                            ? dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : `${dateObj.toLocaleDateString([], { month: 'short', day: 'numeric' })} • ${dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
                        } catch {
                          timeStr = act.timestamp;
                        }
                      }

                      return (
                        <div
                          key={act.id}
                          className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs flex items-start gap-3"
                        >
                          <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                            <Stethoscope className="w-4 h-4" />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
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
        {/* PAGE 2: GOATS (Clean List of Animals, No Category Pills) */}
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
                    className="text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1 cursor-pointer hover:underline"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Herd</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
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
                        Group {selectedGoatProfile.group || 'A'}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {selectedGoatProfile.breed} · {selectedGoatProfile.gender} · {formatGoatAge(selectedGoatProfile.dob)}
                    </p>
                  </div>
                  <div className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 self-start">
                    Status: {selectedGoatProfile.status || 'Active'}
                  </div>
                </div>
              </div>
            ) : (
              /* Herd List */
              <div className="space-y-3">
                {/* Search Bar */}
                <div className="relative">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search herd by tag #, name, breed, or group..."
                    value={goatSearchQuery}
                    onChange={e => setGoatSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xl text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {filteredHerdGoats.map(goat => {
                    const st = (goat.status || 'Active').toLowerCase();
                    const isCritical = st === 'critical' || goat.awaiting_vet_confirmation;
                    const isSick = st.includes('treatment') || st.includes('observation') || st === 'sick';
                    const isQuar = st === 'quarantine';

                    return (
                      <div
                        key={goat.id}
                        onClick={() => setSelectedGoatProfile(goat)}
                        className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 hover:border-blue-500/50 shadow-2xs cursor-pointer transition-all flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-stone-900 dark:text-stone-100 font-mono">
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
                              isCritical
                                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                : isSick
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                                : isQuar
                                ? 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300'
                                : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {goat.status || 'Active'}
                          </span>
                          <ChevronRight className="w-4 h-4 text-stone-400" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PAGE 3: RECORD (Direct Navigation to Full Module Pages)    */}
        {/* ========================================================= */}
        {activeTab === 'record' && (
          <div>
            {activeRecordAction === null ? (
              /* Action List - Exactly matching Goat list card styling & responsiveness */
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {RECORD_ACTION_MENU.map(action => {
                    const Icon = action.icon;
                    const isDeath = action.id === 'death';
                    const hasPendingDeath = isDeath && goatsAwaitingVetDeath.length > 0;
                    const isVaccine = action.id === 'vaccination';
                    const hasScheduledVaccine = isVaccine && scheduledVaccinations.length > 0;

                    return (
                      <button
                        key={action.id}
                        type="button"
                        onClick={() => setActiveRecordAction(action.id)}
                        className={`w-full p-3.5 bg-white dark:bg-stone-900 rounded-2xl border hover:border-blue-500/50 shadow-2xs transition-all cursor-pointer flex items-center justify-between gap-3 text-left active:scale-[0.99] ${
                          hasPendingDeath
                            ? 'border-rose-400 dark:border-rose-700 bg-rose-50/20 dark:bg-rose-950/20'
                            : 'border-stone-200 dark:border-stone-800'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              hasPendingDeath
                                ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400'
                                : 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                            }`}
                          >
                            <Icon className="w-4.5 h-4.5" />
                          </div>
                          <span className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                            {action.label}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {hasPendingDeath && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 animate-pulse">
                              {goatsAwaitingVetDeath.length} to verify
                            </span>
                          )}
                          {hasScheduledVaccine && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                              {scheduledVaccinations.length} scheduled
                            </span>
                          )}
                          <ChevronRight className="w-4 h-4 text-stone-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Full Dedicated Module Page - Responsive on mobile/tablet/desktop */
              <div className="space-y-4">
                <div className="sticky top-14 z-20 bg-stone-100/95 dark:bg-stone-950/95 backdrop-blur-md py-2.5 px-1 sm:px-2 flex items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800">
                  <button
                    type="button"
                    onClick={() => setActiveRecordAction(null)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition-all shadow-xs active:scale-95 cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Vet Actions</span>
                  </button>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800 truncate max-w-[180px] sm:max-w-none">
                      {activeRecordAction === 'health' && 'Clinical Health & Checkups'}
                      {activeRecordAction === 'ultrasound' && 'Breeding / Mating & Ultrasound'}
                      {activeRecordAction === 'death' && 'Mortality Registry & Verification'}
                      {activeRecordAction === 'vaccination' && 'Vaccination Schedule'}
                      {activeRecordAction === 'buck_check' && 'Buck Conditioning & BSE'}
                    </span>
                  </div>
                </div>

                <div className="w-full min-w-0 overflow-x-auto -mx-1 sm:mx-0 px-1 sm:px-0">
                  {activeRecordAction === 'health' && (
                    <HealthCareView onNavigate={() => {}} onOpenAddModal={() => {}} initialTab="checkups" />
                  )}

                  {activeRecordAction === 'ultrasound' && (
                    <BreedingEstimatorView initialTab="mating_breeding" />
                  )}

                  {activeRecordAction === 'death' && (
                    <HealthCareView onNavigate={() => {}} onOpenAddModal={() => {}} initialTab="mortality" />
                  )}

                  {activeRecordAction === 'vaccination' && (
                    <HealthCareView onNavigate={() => {}} onOpenAddModal={() => {}} initialTab="vaccinations" />
                  )}

                  {activeRecordAction === 'buck_check' && (
                    <BreedingEstimatorView initialTab="pre_breeding" />
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PAGE 4: ALERTS (Strictly: Death notification, Expired Drugs, Low Store Inventory) */}
        {/* ========================================================= */}
        {activeTab === 'alerts' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-200 dark:border-stone-800">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Bell className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <span>Clinical &amp; Pharmacy Alerts ({activeAlerts.length})</span>
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Mortality verification, expired medications, and store inventory alerts
                </p>
              </div>
              {activeAlerts.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDismissedAlerts(alertsList.map(a => a.id))}
                  className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer self-start sm:self-auto"
                >
                  Mark All Read
                </button>
              )}
            </div>

            {activeAlerts.length === 0 ? (
              <div className="p-8 sm:p-12 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-2.5" />
                <p className="font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100">
                  No Active Veterinary Alerts
                </p>
                <p className="text-xs text-stone-500 max-w-md mx-auto mt-1">
                  Zero pending deaths awaiting verification, no expired drugs in pharmacy, and medical store inventory is adequately stocked.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeAlerts.map(alert => {
                  const isMortality = alert.category === 'Mortality';
                  const isExpired = alert.category === 'Pharmacy';
                  const isLowStock = alert.category === 'Medical Store';

                  return (
                    <div
                      key={alert.id}
                      className={`p-4 bg-white dark:bg-stone-900 rounded-2xl border shadow-2xs transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        alert.urgency === 'high'
                          ? 'border-rose-300 dark:border-rose-900/60 bg-rose-50/20 dark:bg-rose-950/10'
                          : 'border-amber-300 dark:border-amber-900/60 bg-amber-50/20 dark:bg-amber-950/10'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isMortality
                              ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400'
                              : isExpired
                              ? 'bg-red-100 dark:bg-red-950/80 text-red-600 dark:text-red-400'
                              : 'bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {isMortality && <Skull className="w-5 h-5" />}
                          {isExpired && <AlertTriangle className="w-5 h-5" />}
                          {isLowStock && <AlertCircle className="w-5 h-5" />}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${
                                isMortality
                                  ? 'bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300'
                                  : isExpired
                                  ? 'bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300'
                                  : 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {alert.category}
                            </span>
                            {alert.urgency === 'high' && (
                              <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-1.5 py-0.5 rounded">
                                High Urgency
                              </span>
                            )}
                          </div>
                          <p className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100 mt-1">
                            {alert.title}
                          </p>
                          <p className="text-xs text-stone-600 dark:text-stone-400 mt-0.5">
                            {alert.desc}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-100 dark:border-stone-800 w-full sm:w-auto justify-end">
                        {alert.onAction && alert.actionLabel && (
                          <button
                            type="button"
                            onClick={alert.onAction}
                            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
                          >
                            {alert.actionLabel}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDismissedAlerts(prev => [...prev, alert.id])}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer"
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (4 Pages: Tasks, Goats, Record, Alerts) */}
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
          onClick={() => {
            setActiveTab('record');
            setActiveRecordAction(null);
          }}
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
