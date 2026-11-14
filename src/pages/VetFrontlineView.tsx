import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import {
  GoatRecord,
  KidGrowthRecord,
  FarmTaskItem,
  BreedingRecord,
} from '../types';
import { AnimalRecordDetailModal } from '../components/AnimalRecordDetailModal';
import {
  Stethoscope,
  Scale,
  Package,
  CalendarCheck,
  Calendar,
  Search,
  PlusCircle,
  Plus,
  Bell,
  CheckCircle2,
  Clock,
  HeartPulse,
  Sparkles,
  ShieldAlert,
  Shield,
  Waves,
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
import { FrontlineHeroBanner } from '../components/FrontlineHeroBanner';
import { FrontlineAnimalSearchPane } from '../components/FrontlineAnimalSearchPane';
import { GoatHeadIcon } from '../components/GoatHeadIcon';
import { RecordKiddingModal } from '../components/RecordKiddingModal';
import { PageSkeleton } from '../components/PageSkeleton';
import { TopProgressBar, PullToRefresh } from '../components/loaders';
import {
  getSoldOrDeadIdentifiers,
  isIdentifierSoldOrDead,
  isGoatStatusExited,
  normalizeAnimalKey,
} from '../utils/healthMetricsHelper';

export const VetFrontlineView: React.FC = () => {
  const {
    farmName,
    activeStaffUser,
    activeRole,
    setActiveRole,
    logout,
    goats,
    sales,
    mortalities,
    addGoat,
    addGoatWeightRecord,
    addMedication,
    restockMedication,
    breeding,
    farmTasks,
    toggleTaskDone,
    medications,
    updateQuarantineRoutine,
    activities,
    vaccinationEvents,
    kidGrowthRecords,
    health,
    recordsLoaded,
    refreshFromFirebase,
  } = useFarm();

  const soldOrDeadIds = useMemo(
    () => getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords),
    [goats, sales, mortalities, kidGrowthRecords]
  );

  const isGoatExited = (g: GoatRecord) =>
    isGoatStatusExited(g.status, g.death_date) ||
    isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) ||
    isIdentifierSoldOrDead(g.id, soldOrDeadIds);

  const { showToast } = useToast();
  const { loadingState } = useActionLoading();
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

  // 4 Core Main Navigation Pages matching Staff frontline
  type VetTab = 'tasks' | 'goats' | 'record' | 'alerts';
  const [activeTab, setActiveTab] = useState<VetTab>('tasks');

  // Sub-page in "Goats": switcher between adult goats and kids requiring medical care
  type VetGoatPageTab = 'goats' | 'kids';
  const [goatPageTab, setGoatPageTab] = useState<VetGoatPageTab>('goats');
  const [selectedGoatProfile, setSelectedGoatProfile] = useState<GoatRecord | null>(null);
  const [selectedKidProfile, setSelectedKidProfile] = useState<KidGrowthRecord | null>(null);
  const [goatSearchQuery, setGoatSearchQuery] = useState('');
  const [kidSearchQuery, setKidSearchQuery] = useState('');

  // 6 Vertical Record Action Pages
  type VetRecordAction = 'health' | 'quarantine' | 'ultrasound' | 'death' | 'vaccination' | 'buck_check';
  const [activeRecordAction, setActiveRecordAction] = useState<VetRecordAction | null>(null);
  const [selectedMortalityTag, setSelectedMortalityTag] = useState<string | null>(null);
  const [selectedActionTag, setSelectedActionTag] = useState<string | null>(null);

  // Kidding Modal for Vet Record Birth
  const [isKiddingModalOpen, setIsKiddingModalOpen] = useState(false);
  const [kiddingBreedingRecord, setKiddingBreedingRecord] = useState<BreedingRecord | null>(null);

  // Full detail modal (AnimalRecordDetailModal)
  const [fullDetailGoat, setFullDetailGoat] = useState<GoatRecord | null>(null);
  const [newVetWeightVal, setNewVetWeightVal] = useState<number>(0);
  const [newVetWeightDate, setNewVetWeightDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

  const vetName = activeStaffUser?.full_name || 'Veterinary Officer';
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Phone hardware & browser gesture back button handling
  useEffect(() => {
    const handlePopState = () => {
      if (selectedGoatProfile) {
        setSelectedGoatProfile(null);
      } else if (selectedKidProfile) {
        setSelectedKidProfile(null);
      } else if (activeRecordAction) {
        setActiveRecordAction(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [activeRecordAction, selectedGoatProfile, selectedKidProfile]);

  const handleOpenRecordAction = (action: VetRecordAction, animalTag?: string | null) => {
    try {
      window.history.pushState({ vetAction: action }, '');
    } catch {}
    setSelectedActionTag(animalTag ?? null);
    if (action !== 'death') {
      setSelectedMortalityTag(null);
    }
    setActiveRecordAction(action);
  };

  const handleBackAction = () => {
    setSelectedActionTag(null);
    setSelectedMortalityTag(null);
    if (window.history.state?.vetAction) {
      window.history.back();
    } else {
      setActiveRecordAction(null);
    }
  };

  const handleSelectGoatProfile = (goat: GoatRecord | null) => {
    if (goat) {
      try {
        window.history.pushState({ goatProfile: goat.id }, '');
      } catch {}
    }
    setSelectedGoatProfile(goat);
  };

  const handleBackFromGoatProfile = () => {
    if (window.history.state?.goatProfile) {
      window.history.back();
    } else {
      setSelectedGoatProfile(null);
    }
  };

  const handleSelectKidProfile = (kid: KidGrowthRecord | null) => {
    if (kid) {
      try {
        window.history.pushState({ kidProfile: kid.id }, '');
      } catch {}
    }
    setSelectedKidProfile(kid);
  };

  const handleBackFromKidProfile = () => {
    if (window.history.state?.kidProfile) {
      window.history.back();
    } else {
      setSelectedKidProfile(null);
    }
  };

  // -------------------------------------------------------------
  // 1. TASKS: Due Activities (Quarantine, Vaccinations, Clinical Cases)
  // -------------------------------------------------------------

  // Quarantine Goats (excluding Sold / Dead / Deceased)
  const quarantineGoats = useMemo(() => {
    return goats.filter(g => !isGoatExited(g) && (g.status || '').toLowerCase() === 'quarantine');
  }, [goats, soldOrDeadIds]);

  const activeLivingGoats = useMemo(() => {
    return goats.filter(
      g => !isGoatExited(g) && g.status !== 'Awaiting Vet' && !g.awaiting_vet_confirmation
    );
  }, [goats, soldOrDeadIds]);

  const getLiveVaccinationCount = (v: any): number => {
    if (v.goat_ids && v.goat_ids.length > 0) {
      return v.goat_ids.filter((rawId: string) => {
        if (isIdentifierSoldOrDead(rawId, soldOrDeadIds)) return false;
        const clean = normalizeAnimalKey(rawId);
        const match = goats.find(g => normalizeAnimalKey(g.tag_number) === clean || g.id === rawId);
        return !match || (!isGoatExited(match) && match.status !== 'Awaiting Vet' && !match.awaiting_vet_confirmation);
      }).length;
    }
    if (v.target_group && v.scope !== 'all') {
      if (goats.length === 0) return v.animal_count || 1;
      return activeLivingGoats.filter(
        g => (g.group || '').toLowerCase() === v.target_group.toLowerCase()
      ).length;
    }
    if (v.scope === 'all' || (v.target_label || '').toLowerCase().includes('all')) {
      return goats.length === 0 ? (v.animal_count || 1) : activeLivingGoats.length;
    }
    if (v.target_label && isIdentifierSoldOrDead(v.target_label, soldOrDeadIds)) {
      return 0;
    }
    return v.animal_count || 1;
  };

  const isTaskForExitedGoat = (t: FarmTaskItem): boolean => {
    if (t.goat_id && isIdentifierSoldOrDead(t.goat_id, soldOrDeadIds)) return true;
    const text = `${t.title || ''} ${t.description || ''}`.toUpperCase();
    for (const key of soldOrDeadIds) {
      if (key && key.length >= 3) {
        const regex = new RegExp(`(^|[^A-Z0-9])#?${key.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}([^A-Z0-9]|$)`, 'i');
        if (regex.test(text)) return true;
      }
    }
    return false;
  };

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

  // Vaccinations Scheduled by Owner / Admin (Strictly exclude quarantine routines and sold/dead animals)
  const scheduledVaccinations = useMemo<ScheduledVaccineItem[]>(() => {
    const isQuarantineItem = (title?: string, desc?: string, cat?: string, target?: string) => {
      const combinedStr = `${title || ''} ${desc || ''} ${cat || ''} ${target || ''}`.toLowerCase();
      return combinedStr.includes('quarant');
    };

    const fromEvents: ScheduledVaccineItem[] = (vaccinationEvents || [])
      .filter(
        v =>
          (v.status === 'Scheduled' || v.status === 'Overdue') &&
          !isQuarantineItem(v.vaccine_name, v.notes, undefined, v.target_label) &&
          getLiveVaccinationCount(v) > 0
      )
      .map(v => ({
        id: v.id,
        source: 'event',
        title: v.vaccine_name,
        target: v.target_label || (v.target_group ? `Group ${v.target_group}` : 'Herd'),
        targetGroup: v.target_group,
        date: v.date,
        status: (v.status === 'Overdue' ? 'Overdue' : 'Scheduled') as 'Scheduled' | 'Overdue',
        animalCount: getLiveVaccinationCount(v),
        notes: v.notes,
        protocol: v.protocol,
        scheduledBy: 'Owner / Admin',
      }));

    const fromTasks: ScheduledVaccineItem[] = (farmTasks || [])
      .filter(
        t =>
          !t.is_completed &&
          !isTaskForExitedGoat(t) &&
          !isQuarantineItem(t.title, t.description, t.category, t.tag) &&
          ((t.category || '').toLowerCase() === 'vaccination' ||
            (t.title || '').toLowerCase().includes('vaccin') ||
            (t.description || '').toLowerCase().includes('vaccin'))
      )
      .map(t => ({
        id: t.id,
        source: 'task',
        title: t.title,
        target: t.tag ? t.tag.replace(/^#+/, '') : 'Scheduled Herd',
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
      if (isQuarantineItem(task.title, task.notes)) continue;
      const exists = combined.some(
        c => c.title.toLowerCase() === task.title.toLowerCase() && c.date === task.date
      );
      if (!exists) {
        combined.push(task);
      }
    }

    return combined;
  }, [vaccinationEvents, farmTasks, goats, activeLivingGoats, soldOrDeadIds]);

  // Animals Flagged or Reported by Staff
  const flaggedClinicalGoats = useMemo(() => {
    const list: any[] = [];
    const seenTags = new Set<string>();

    // 1. Goats in herd with clinical / observation status (strictly excluding Sold / Dead)
    goats
      .filter(g => {
        if (isGoatExited(g)) return false;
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
      .forEach(g => {
        const cleanTag = (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase();
        seenTags.add(cleanTag);
        list.push(g);
      });

    // 2. Any goat or kid from active health records reported by staff or unresolved (exclude Sold / Dead)
    (health || [])
      .filter(h => {
        const st = (h.status || '').toLowerCase().trim();
        if (st === 'recovered' || st === 'healthy' || st === 'deceased' || st === 'culled') return false;
        if (isIdentifierSoldOrDead(h.goat_id, soldOrDeadIds)) return false;
        return (
          st === 'observation' ||
          st === 'under observation' ||
          st === 'under treatment' ||
          st === 'critical' ||
          h.checkup_type === 'Illness' ||
          Boolean(h.reported_by)
        );
      })
      .forEach(h => {
        const cleanTag = (h.goat_id || '').replace(/^#+/, '').trim().toUpperCase();
        if (cleanTag && !seenTags.has(cleanTag) && !isIdentifierSoldOrDead(cleanTag, soldOrDeadIds)) {
          seenTags.add(cleanTag);
          const matchedGoat = goats.find(
            g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag || g.id === h.goat_id
          );
          if (matchedGoat) {
            if (!isGoatExited(matchedGoat)) {
              list.push({
                ...matchedGoat,
                notes: h.notes || `Reported: ${h.condition}`,
              });
            }
          } else {
            const matchedKid = (kidGrowthRecords || []).find(
              k => (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag
            );
            if (!matchedKid || !isGoatStatusExited(matchedKid.status)) {
              list.push({
                id: `flagged-kid-${h.id}`,
                tag_number: cleanTag,
                name: matchedKid?.kid_name || 'Kid',
                breed: 'Kid',
                group: 'Nursery',
                status: h.status || 'Observation',
                notes: h.notes || `Reported: ${h.condition}`,
                isKid: true,
              });
            }
          }
        }
      });

    return list.sort((a, b) => {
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
  }, [goats, health, kidGrowthRecords, soldOrDeadIds]);

  const isVetTask = (t: FarmTaskItem): boolean => {
    if (t.assigned_to_role === 'Vet') return true;
    if (t.assigned_to_role === 'Staff') return false;
    const cat = (t.category || '').toLowerCase();
    if (cat === 'vaccination' || cat === 'medical' || cat === 'deworming' || cat === 'clinical' || cat === 'health') return true;
    const title = (t.title || '').toLowerCase();
    const desc = (t.description || '').toLowerCase();
    return (
      title.includes('vaccin') ||
      title.includes('necropsy') ||
      title.includes('post-mortem') ||
      title.includes('clinical') ||
      title.includes('booster') ||
      title.includes('treatment') ||
      title.includes('deworm') ||
      title.includes('examination') ||
      desc.includes('clinical') ||
      desc.includes('veterinary') ||
      t.tag === 'Health Check'
    );
  };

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

  // Today's active clinical tasks assigned to Vet (including staff reported sick animal examinations!)
  const vetTodayTasks = useMemo(() => {
    const list: FarmTaskItem[] = [];
    const seenIds = new Set<string>();

    (farmTasks || []).forEach(t => {
      if (!t || t.is_completed || isTaskForExitedGoat(t)) return;
      // Due today or overdue
      if (t.due_date && t.due_date > todayStr) return;

      const isDirectedToVet =
        t.assigned_to_role === 'Vet' ||
        isVetTask(t) ||
        (t.assigned_to_name && (
          t.assigned_to_name.trim().toLowerCase() === vetName.trim().toLowerCase() ||
          t.assigned_to_name.trim().toLowerCase() === (activeStaffUser?.username || '').trim().toLowerCase()
        ));

      if (isDirectedToVet && !seenIds.has(t.id)) {
        seenIds.add(t.id);
        list.push(t);
      }
    });

    return list.sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));
  }, [farmTasks, todayStr, vetName, activeStaffUser, soldOrDeadIds]);

  // Future scheduled tasks assigned to Vet by the owner or management
  const vetScheduledTasks = useMemo(() => {
    const list: FarmTaskItem[] = [];
    const seenIds = new Set<string>();

    // 1. Owner-assigned tasks in farmTasks scheduled for future dates
    (farmTasks || []).forEach(t => {
      if (!t || t.is_completed || isTaskForExitedGoat(t)) return;
      if (!t.due_date || t.due_date <= todayStr) return;

      const isDirectedToVet =
        t.assigned_to_role === 'Vet' ||
        isVetTask(t) ||
        (t.assigned_to_name && (
          t.assigned_to_name.trim().toLowerCase() === vetName.trim().toLowerCase() ||
          t.assigned_to_name.trim().toLowerCase() === (activeStaffUser?.username || '').trim().toLowerCase()
        ));

      if (isDirectedToVet && !seenIds.has(t.id)) {
        seenIds.add(t.id);
        list.push(t);
      }
    });

    // 2. Scheduled future vaccination events (exclude if all targets sold/dead)
    (vaccinationEvents || []).forEach(v => {
      if (v.status !== 'Scheduled' || !v.date || v.date <= todayStr) return;
      const liveCount = getLiveVaccinationCount(v);
      if (liveCount <= 0) return;
      const id = `event-vaccine-${v.id}`;
      if (!seenIds.has(id)) {
        seenIds.add(id);
        list.push({
          id,
          title: `Vaccination: ${v.vaccine_name} (${v.target_label || (v.target_group ? `Group ${v.target_group}` : 'Herd')})`,
          category: 'vaccination',
          due_date: v.date,
          urgency: 'upcoming',
          description: v.notes || `Scheduled ${v.vaccine_name} vaccination for ${liveCount} head. Protocol: ${v.protocol || 'Standard dosage'}.`,
          is_important: true,
          is_completed: false,
          created_at: v.date,
          assigned_to_role: 'Vet',
        });
      }
    });

    // 3. Pre-kidding CD/T boosters for pregnant does within 35 days (exclude sold/dead does)
    (breeding || []).forEach(b => {
      if (b.status === 'Delivered' || b.status === 'Failed' || !b.expected_birth) return;
      if (isIdentifierSoldOrDead(b.female_id, soldOrDeadIds)) return;
      const doeMatch = goats.find(g => normalizeAnimalKey(g.tag_number) === normalizeAnimalKey(b.female_id));
      if (doeMatch && isGoatExited(doeMatch)) return;
      const cdtDueDate = new Date(new Date(b.expected_birth).getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      if (cdtDueDate > todayStr) {
        const id = `task-cdt-${b.female_id}-${b.id}`;
        if (!seenIds.has(id)) {
          seenIds.add(id);
          list.push({
            id,
            title: `Administer Pre-Kidding CD/T Booster (${b.female_id})`,
            goat_id: b.female_id,
            tag: 'Gestation',
            category: 'vaccination',
            assigned_to_role: 'Vet',
            due_date: cdtDueDate,
            urgency: 'upcoming',
            description: `Boost colostrum maternal antibodies 30 days before expected delivery date ${b.expected_birth}. Clostridium perfringens C&D + Tetanus.`,
            is_important: true,
            is_completed: false,
            created_at: b.mating_date || todayStr,
          });
        }
      }
    });

    return list.sort((a, b) => (a.due_date || '').localeCompare(b.due_date || ''));
  }, [farmTasks, vaccinationEvents, breeding, goats, activeLivingGoats, soldOrDeadIds, todayStr, vetName, activeStaffUser]);

  const pendingDueCount = useMemo(() => {
    const qCount = quarantineGoats.length > 0 ? 1 : 0;
    return qCount + scheduledVaccinations.length + flaggedClinicalGoats.length + vetTodayTasks.length;
  }, [quarantineGoats, scheduledVaccinations, flaggedClinicalGoats, vetTodayTasks]);

  const handleMarkTaskDone = async (taskId: string, title?: string, dueDate?: string) => {
    const targetTask = farmTasks.find(t => t.id === taskId);
    const effectiveDueDate = dueDate || targetTask?.due_date;
    if (effectiveDueDate && effectiveDueDate > todayStr) {
      showToast(`Scheduled for ${effectiveDueDate}. Tasks cannot be marked done before their scheduled date.`, 'error');
      return;
    }
    try {
      await toggleTaskDone(taskId, true, title, vetName);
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
      showToast(`Certified: ${routineName} for ${goatTag.replace(/^#+/, '')}`, 'success');
    } catch {
      showToast('Could not record routine', 'error');
    }
  };

  const allHerdGoats = useMemo(() => {
    return goats.filter(g => {
      if (isGoatExited(g)) return false;
      const st = (g.status || 'Active').toLowerCase();
      // Animals with Active, Sold, Dead, Deceased do not appear to the vet goats list
      if (st === 'active') {
        if (g.awaiting_vet_confirmation) {
          return true;
        }
        return false;
      }
      return true;
    });
  }, [goats, soldOrDeadIds]);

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

  // Kids requiring medical care (same clinical criteria as adult goats)
  const medicalKids = useMemo(() => {
    return (kidGrowthRecords || []).filter(kid => {
      const cleanTag = (kid.kid_tag || '').replace(/^#+/, '').trim().toUpperCase();
      if (
        isGoatStatusExited(kid.status) ||
        isIdentifierSoldOrDead(kid.kid_tag, soldOrDeadIds) ||
        isIdentifierSoldOrDead(kid.id, soldOrDeadIds)
      ) {
        return false;
      }

      // Check if matching goat record in goats has active medical condition (or exited)
      const matchingGoat = goats.find(g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag);
      if (matchingGoat) {
        if (isGoatExited(matchingGoat)) return false;
        const gst = (matchingGoat.status || '').toLowerCase();
        if (gst && gst !== 'active') {
          return true;
        }
        if (matchingGoat.awaiting_vet_confirmation) return true;
      }

      // Check kid status
      const kst = (kid.status || '').toLowerCase();
      if (
        kst.includes('treatment') ||
        kst.includes('observation') ||
        kst.includes('quarantine') ||
        kst === 'critical' ||
        kst === 'awaiting vet' ||
        kst === 'sick'
      ) {
        return true;
      }

      // Check if notes indicate illness
      if (kid.notes && /sick|observation|treatment|clinic|injury|cough|fever|diarrhea/i.test(kid.notes)) {
        return true;
      }

      // Check active health records for this kid
      const activeHealth = (health || []).find(h => {
        const hTag = (h.goat_id || '').replace(/^#+/, '').trim().toUpperCase();
        if (hTag !== cleanTag) return false;
        const hst = (h.status || '').toLowerCase();
        return hst !== 'recovered' && hst !== 'healthy' && hst !== 'deceased' && hst !== 'culled';
      });
      if (activeHealth) return true;

      return false;
    });
  }, [kidGrowthRecords, goats, health, soldOrDeadIds]);

  const filteredMedicalKids = useMemo(() => {
    const q = kidSearchQuery.trim().toLowerCase();
    if (!q) return medicalKids;
    return medicalKids.filter(k =>
      k.kid_tag.toLowerCase().includes(q) ||
      (k.kid_name && k.kid_name.toLowerCase().includes(q)) ||
      (k.breed && k.breed.toLowerCase().includes(q)) ||
      (k.notes && k.notes.toLowerCase().includes(q))
    );
  }, [medicalKids, kidSearchQuery]);

  // -------------------------------------------------------------
  // 3. RECORD: 6 Actions Menu (Takes vet to module pages)
  // -------------------------------------------------------------
  const goatsAwaitingVetDeath = useMemo(() => {
    return goats.filter(
      g => !isGoatExited(g) && (g.status === 'Awaiting Vet' || Boolean(g.awaiting_vet_confirmation))
    );
  }, [goats, soldOrDeadIds]);

  const handleVetSaveGoatWeight = async (goat: GoatRecord, weight: number, date?: string) => {
    if (isGoatExited(goat)) {
      showToast('No actions can be recorded for sold or deceased animals.', 'error');
      return;
    }
    if (weight <= 0) {
      showToast('Please enter a valid weight', 'error');
      return;
    }
    const weighDate = date || todayStr;
    await addGoatWeightRecord(goat.id, weight, weighDate);
    setNewVetWeightVal(0);
    showToast(`Weight recorded: ${weight} kg for #${goat.tag_number.replace(/^#+/, '')} (${weighDate})`, 'success');
  };

  const handleVetSaveKidWeight = async (kid: KidGrowthRecord, weight: number, date?: string) => {
    if (
      isGoatStatusExited(kid.status) ||
      isIdentifierSoldOrDead(kid.kid_tag, soldOrDeadIds) ||
      isIdentifierSoldOrDead(kid.id, soldOrDeadIds)
    ) {
      showToast('No actions can be recorded for sold or deceased animals.', 'error');
      return;
    }
    if (weight <= 0) {
      showToast('Please enter a valid weight', 'error');
      return;
    }
    const weighDate = date || todayStr;
    const cleanTag = kid.kid_tag.replace(/^#+/, '').trim().toUpperCase();
    const matchingGoat = goats.find(g => g.tag_number.replace(/^#+/, '').trim().toUpperCase() === cleanTag);
    await addGoatWeightRecord(matchingGoat ? matchingGoat.id : kid.kid_tag, weight, weighDate);
    setNewVetWeightVal(0);
    showToast(`Weight recorded: ${weight} kg for #${kid.kid_tag.replace(/^#+/, '')} (${weighDate})`, 'success');
  };

  const RECORD_ACTION_MENU = useMemo(() => [
    {
      id: 'health' as const,
      label: 'Health Check',
      icon: Stethoscope,
      circleClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60',
      badge: 0,
    },
    {
      id: 'quarantine' as const,
      label: 'Quarantine',
      icon: Shield,
      circleClass: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60',
      badge: 0,
    },
    {
      id: 'ultrasound' as const,
      label: 'Ultrasound',
      icon: Waves,
      circleClass: 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-800/60',
      badge: 0,
    },
    {
      id: 'death' as const,
      label: 'Confirm Death',
      icon: Skull,
      circleClass: 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900/40',
      badge: goatsAwaitingVetDeath.length,
    },
    {
      id: 'vaccination' as const,
      label: 'Vaccinate',
      icon: Syringe,
      circleClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60',
      badge: scheduledVaccinations.length,
    },
    {
      id: 'buck_check' as const,
      label: 'Buck Check (BSE)',
      icon: Sparkles,
      circleClass: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60',
      badge: 0,
    },
  ], [goatsAwaitingVetDeath, scheduledVaccinations]);

  // -------------------------------------------------------------
  // 4. ALERTS DATA (Strictly: Death notification count only without tag, Expired drugs, Low medical inventory)
  // -------------------------------------------------------------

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
        actionLabel: 'Attend',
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

  const contentWidthClass = 'w-full px-3.5 sm:px-5 lg:px-6';

  // Dynamic page title reflecting the current active view/sub-page
  const getPageTitle = (): string => {
    if (activeTab === 'tasks') return 'Tasks';
    if (activeTab === 'goats') {
      if (selectedGoatProfile) return `#${selectedGoatProfile.tag_number.replace(/^#+/, '')}`;
      if (selectedKidProfile) return `#${selectedKidProfile.kid_tag.replace(/^#+/, '')}`;
      return 'Goats';
    }
    if (activeTab === 'record') {
      if (activeRecordAction === 'health') return 'Clinical Treatment';
      if (activeRecordAction === 'quarantine') return 'Quarantine Ward';
      if (activeRecordAction === 'death') return 'Confirm Mortality';
      if (activeRecordAction === 'ultrasound') return 'Ultrasound';
      if (activeRecordAction === 'vaccination') return 'Vaccination';
      if (activeRecordAction === 'buck_check') return 'Buck Breeding Soundness';
      return 'Record';
    }
    if (activeTab === 'alerts') return 'Notifications';
    return 'Tasks';
  };

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-stone-950 text-stone-900 dark:text-stone-100 pb-24 sm:pb-28 font-sans">
      <TopProgressBar isActive={!recordsLoaded || isRefreshing || loadingState.isLoading} />
      {/* Top Header & Sticky Animal Search Bar adopting the user's screenshot layout */}
      <FrontlineAnimalSearchPane
        role="Vet"
        title={getPageTitle()}
        notificationCount={activeAlerts.length}
        onNotificationClick={() => setActiveTab('alerts')}
        onHomeClick={() => {
          setActiveTab('tasks');
          setSelectedGoatProfile(null);
          setSelectedKidProfile(null);
          setActiveRecordAction(null);
          setSelectedActionTag(null);
          setSelectedMortalityTag(null);
        }}
        onMenuClick={() => {
          setActiveTab('tasks');
          setSelectedGoatProfile(null);
          setSelectedKidProfile(null);
          setActiveRecordAction(null);
          setSelectedActionTag(null);
          setSelectedMortalityTag(null);
        }}
        onNavigateToHealth={(animalTag) => {
          handleOpenRecordAction('health', animalTag);
          setActiveTab('record');
        }}
        onNavigateToQuarantine={(animalTag) => {
          handleOpenRecordAction('quarantine', animalTag);
          setActiveTab('record');
        }}
        onNavigateToVaccinate={(animalTag) => {
          handleOpenRecordAction('vaccination', animalTag);
          setActiveTab('record');
        }}
        onNavigateToUltrasound={(animalTag) => {
          handleOpenRecordAction('ultrasound', animalTag);
          setActiveTab('record');
        }}
        onNavigateToMortality={(animalTag) => {
          setSelectedMortalityTag(animalTag);
          handleOpenRecordAction('death', animalTag);
          setActiveTab('record');
        }}
        onNavigateToBuckPrep={(buckTag) => {
          handleOpenRecordAction('buck_check', buckTag);
          setActiveTab('record');
        }}
        onRecordBirth={(doeTag, breedingRec) => {
          const rec =
            breedingRec ||
            breeding.find(b => {
              const f = (b.female_id || '').replace(/^#+/, '').trim().toUpperCase();
              return f === doeTag.replace(/^#+/, '').trim().toUpperCase() && b.status !== 'Delivered' && b.status !== 'Failed';
            });
          if (rec) {
            setKiddingBreedingRecord(rec);
          } else {
            setKiddingBreedingRecord({
              id: `temp-${Date.now()}`,
              female_id: doeTag,
              male_id: 'Herd Sire',
              mating_date: todayStr,
              expected_birth: todayStr,
              status: 'Active',
            } as BreedingRecord);
          }
          setIsKiddingModalOpen(true);
        }}
      />

      <header className="bg-white/90 dark:bg-[#0D1A15]/90 backdrop-blur-md border-b border-emerald-200/70 dark:border-emerald-800/50">

        {/* Desktop / Tablet Nav Switcher (3 Pages: Tasks, Goats, Record) */}
        <div className={`${contentWidthClass} pb-2.5 hidden sm:flex items-center gap-2 overflow-x-auto`}>
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'tasks'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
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
              setSelectedKidProfile(null);
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'goats'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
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
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-stone-600 dark:text-stone-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Record</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className={`${contentWidthClass} py-4 sm:py-6`}>
        <PullToRefresh onRefresh={handlePullRefresh}>
        {!recordsLoaded ? (
          <PageSkeleton />
        ) : (
        <>
        {/* ========================================================= */}
        {/* PAGE 1: TASKS (Quarantine, Vaccination Schedule, Flagged Animals) */}
        {/* ========================================================= */}
        {activeTab === 'tasks' && (
          <div className="space-y-4">
            <div className="pb-1 border-b border-emerald-200/80 dark:border-emerald-800/50">
              <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span>Clinical Tasks ({pendingDueCount})</span>
              </h2>
            </div>

            {/* 1. QUARANTINE BOX: Only shown when quarantine count > 0 */}
            {quarantineGoats.length > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 shadow-xs flex items-center justify-between gap-3">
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

                <button
                  type="button"
                  onClick={() => {
                    handleOpenRecordAction('quarantine');
                    setActiveTab('record');
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs flex items-center gap-1.5 shrink-0"
                >
                  <span>Action</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* 2. VACCINATION SCHEDULE: Only shown when scheduled count > 0 */}
            {scheduledVaccinations.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-bold text-xs uppercase tracking-wider">
                    <Syringe className="w-4 h-4" />
                    <span>Vaccination Schedule ({scheduledVaccinations.length})</span>
                  </div>
                </div>

                <div className="space-y-2">
                  {scheduledVaccinations.map(v => (
                    <div
                      key={v.id}
                      className="p-3.5 bg-white dark:bg-[#131F1A] rounded-2xl border border-emerald-200/80 dark:border-emerald-800/50 shadow-2xs flex items-center justify-between gap-3"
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
                                : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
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
                            handleOpenRecordAction('vaccination');
                            setActiveTab('record');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <Syringe className="w-3.5 h-3.5" />
                          <span>Administer</span>
                        </button>
                        {v.taskId ? (
                          <button
                            type="button"
                            onClick={() => handleMarkTaskDone(v.taskId!, v.title, v.date)}
                            className="px-2.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 text-xs font-semibold cursor-pointer"
                          >
                            Done
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. FLAGGED ANIMALS: Only shown when flagged count > 0 */}
            {flaggedClinicalGoats.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                    <HeartPulse className="w-4 h-4" />
                    <span>Flagged Animals ({flaggedClinicalGoats.length})</span>
                  </div>
                  <span className="text-[11px] text-stone-500">Reported by farm staff</span>
                </div>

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
                              {g.tag_number.replace(/^#+/, '')}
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
                              setSelectedMortalityTag(g.tag_number.replace(/^#+/, ''));
                              handleOpenRecordAction('death');
                            } else {
                              handleOpenRecordAction('health');
                            }
                            setActiveTab('record');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                        >
                          {isDeathReport ? 'Attend' : 'Examine'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3.5. CLINICAL TASKS & SICK ANIMAL EXAMINATIONS DUE TODAY */}
            {vetTodayTasks.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-bold text-xs uppercase tracking-wider">
                    <Stethoscope className="w-4 h-4" />
                    <span>Clinical Tasks & Staff Reports ({vetTodayTasks.length})</span>
                  </div>
                  <span className="text-[11px] text-stone-500">Due today / staff requests</span>
                </div>

                <div className="space-y-2">
                  {vetTodayTasks.map(task => {
                    const cleanTag = task.goat_id ? task.goat_id.replace(/^#+/, '') : '';
                    return (
                      <div
                        key={task.id}
                        className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-rose-200 dark:border-rose-900/60 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-stone-900 dark:text-stone-100 font-mono">
                              {task.title}
                            </span>
                            {cleanTag && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                                #{cleanTag}
                              </span>
                            )}
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                              {task.urgency === 'high' || task.urgency === 'urgent' ? 'High Priority' : 'Due Today'}
                            </span>
                          </div>
                          {task.description && (
                            <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                              {task.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              handleOpenRecordAction('health');
                              setActiveTab('record');
                            }}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <Stethoscope className="w-3.5 h-3.5" />
                            <span>Examine &amp; Treat</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMarkTaskDone(task.id, task.title, task.due_date)}
                            className="px-2.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 text-xs font-semibold cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. HEALTHY HERD EMPTY STATE: When Quarantine, Vaccinations, Flagged, and Today's Tasks are all 0 */}
            {quarantineGoats.length === 0 && scheduledVaccinations.length === 0 && flaggedClinicalGoats.length === 0 && vetTodayTasks.length === 0 && (
              <div className="p-8 text-center bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    All Animals Are Healthy
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 max-w-sm mx-auto">
                    No animals under quarantine, no vaccinations due, and no clinical cases flagged by staff.
                  </p>
                </div>
              </div>
            )}

            {/* Scheduled Tasks Section (Owner-scheduled veterinary procedures) */}
            <div className="bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-100 dark:border-emerald-800/50">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold text-sm">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-900 dark:text-white text-base">
                      Scheduled Tasks
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Tasks scheduled by farm owner for veterinary care
                    </p>
                  </div>
                </div>

                <div className="text-xs sm:text-sm font-semibold text-stone-700 dark:text-stone-300">
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {vetScheduledTasks.length}
                  </span>{' '}
                  upcoming {vetScheduledTasks.length === 1 ? 'task' : 'tasks'}
                </div>
              </div>

              {vetScheduledTasks.length === 0 ? (
                <div className="text-xs text-stone-500 dark:text-stone-400 py-3 italic">
                  No upcoming tasks scheduled by the owner.
                </div>
              ) : (
                <div className="space-y-2.5 pt-1">
                  {vetScheduledTasks.map((task, idx) => {
                    const daysRemaining = task.due_date ? getDaysDiff(task.due_date) : 0;
                    const countdownLabel = daysRemaining === 1 ? 'Tomorrow' : `In ${daysRemaining} days`;

                    return (
                      <div
                        key={task.id}
                        className="p-3.5 sm:p-4 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200/60 dark:border-stone-700">
                              {task.category || 'Clinical'}
                            </span>
                            <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 font-mono">
                              <Calendar className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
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
                            onClick={() => handleMarkTaskDone(task.id, task.title, task.due_date)}
                            className="px-3.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-stone-700 dark:text-stone-300 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-semibold border border-emerald-200/80 dark:border-emerald-800/60 transition-colors cursor-pointer flex items-center gap-1"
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
        {/* PAGE 2: GOATS & KIDS (Clinical List of Animals)           */}
        {/* ========================================================= */}
        {activeTab === 'goats' && (
          <div className="space-y-4">
            {/* Top Switcher: Adult Goats vs Kids */}
            <div className="flex items-center gap-2 border-b border-emerald-200/80 dark:border-emerald-800/50 pb-3">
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
                    : 'bg-stone-100 dark:bg-stone-850 text-stone-600 dark:text-stone-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                }`}
              >
                Adult Goats ({allHerdGoats.length})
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
                    : 'bg-stone-100 dark:bg-stone-850 text-stone-600 dark:text-stone-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                }`}
              >
                Kids ({medicalKids.length})
              </button>
            </div>

            {/* ADULT GOATS SECTION */}
            {goatPageTab === 'goats' && (
              <div className="space-y-3">
                {selectedGoatProfile ? (
                  /* Single Goat Clinical Dossier */
                  <div className="bg-white dark:bg-[#131F1A] rounded-2xl border border-emerald-200/85 dark:border-emerald-800/60 p-4 sm:p-6 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={handleBackFromGoatProfile}
                        className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 cursor-pointer hover:underline"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Herd</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenRecordAction('health');
                          setActiveTab('record');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Treat This Goat
                      </button>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 dark:border-stone-800 pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-2xl font-bold text-stone-900 dark:text-stone-100 font-mono">
                            {selectedGoatProfile.tag_number.replace(/^#+/, '')}
                          </h2>
                          <span className="text-xs font-bold text-stone-600 dark:text-stone-300">
                            Group {selectedGoatProfile.group || 'A'}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500 mt-0.5">
                          {selectedGoatProfile.breed} · {selectedGoatProfile.gender} · {formatGoatAge(selectedGoatProfile.dob)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 self-start">
                          Status: {selectedGoatProfile.status || 'Active'}
                        </div>
                        <button
                          type="button"
                          onClick={() => setFullDetailGoat(selectedGoatProfile)}
                          className="px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 border border-stone-200 dark:border-stone-700"
                        >
                          <span>Full Dossier</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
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
                            value={newVetWeightDate}
                            onChange={e => setNewVetWeightDate(e.target.value)}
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
                            value={newVetWeightVal || ''}
                            onChange={e => setNewVetWeightVal(parseFloat(e.target.value) || 0)}
                            className="w-24 px-2 py-1 bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono text-stone-900 dark:text-stone-100"
                            required
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleVetSaveGoatWeight(selectedGoatProfile, newVetWeightVal, newVetWeightDate)}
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
                                    <tr key={log.id || idx} className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-emerald-50/50 dark:hover:bg-stone-800/40`}>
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
                                      <td className="px-3 py-2 font-semibold text-emerald-700 dark:text-emerald-400">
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
                        className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 rounded-xl text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
                      />
                    </div>

                    {filteredHerdGoats.length === 0 ? (
                      <div className="p-8 sm:p-12 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-emerald-200/80 dark:border-emerald-800/50 shadow-2xs space-y-2">
                        <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-1" />
                        <p className="font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100">
                          No Animals Requiring Medical Care
                        </p>
                        <p className="text-xs text-stone-500 max-w-md mx-auto">
                          {goatSearchQuery
                            ? `No clinical or flagged cases match "${goatSearchQuery}".`
                            : 'All animals in the herd are healthy and active. Only goats in treatment, quarantine, observation, or awaiting vet check appear here.'}
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {filteredHerdGoats.map(goat => {
                          const st = (goat.status || 'Active').toLowerCase();
                          const isCritical = st === 'critical' || goat.awaiting_vet_confirmation;
                          const isSick = st.includes('treatment') || st.includes('observation') || st === 'sick';
                          const isQuar = st === 'quarantine';

                          return (
                            <div
                              key={goat.id}
                              onClick={() => setFullDetailGoat(goat)}
                              className="p-3.5 bg-white dark:bg-[#131F1A] rounded-2xl border border-emerald-200/80 dark:border-emerald-800/50 hover:border-emerald-500/70 shadow-2xs cursor-pointer transition-all flex items-center justify-between gap-3"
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
                    )}
                  </div>
                )}
              </div>
            )}

            {/* KIDS REQUIRING MEDICAL CARE SECTION */}
            {goatPageTab === 'kids' && (
              <div className="space-y-3">
                {selectedKidProfile ? (
                  /* Single Kid Clinical Dossier */
                  <div className="bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 p-4 sm:p-6 shadow-2xs space-y-4">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={handleBackFromKidProfile}
                        className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 cursor-pointer hover:underline"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Back to Kids</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          handleOpenRecordAction('health');
                          setActiveTab('record');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        Treat This Kid
                      </button>
                    </div>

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
                      <div className="text-xs font-bold px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 self-start">
                        Status: {selectedKidProfile.status || 'Observation'}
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
                        <span className="text-stone-400 block">Current Weight</span>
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

                    {selectedKidProfile.notes && (
                      <div className="p-3.5 bg-stone-50 dark:bg-stone-850/60 rounded-xl border border-stone-200/80 dark:border-stone-800 text-xs">
                        <span className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                          Clinical & Sighting Notes
                        </span>
                        <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
                          {selectedKidProfile.notes}
                        </p>
                      </div>
                    )}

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
                            value={newVetWeightDate}
                            onChange={e => setNewVetWeightDate(e.target.value)}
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
                            placeholder="e.g. 5.5"
                            value={newVetWeightVal || ''}
                            onChange={e => setNewVetWeightVal(parseFloat(e.target.value) || 0)}
                            className="w-24 px-2 py-1 bg-white dark:bg-stone-850 border border-stone-300 dark:border-stone-700 rounded-md text-xs font-bold font-mono text-stone-900 dark:text-stone-100"
                            required
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => handleVetSaveKidWeight(selectedKidProfile, newVetWeightVal, newVetWeightDate)}
                          className="px-3.5 py-1.5 bg-[#0e382c] hover:bg-[#13493a] text-white rounded-md text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 shadow-2xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save &amp; Calculate</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Kids List */
                  <div className="space-y-3">
                    {/* Search Bar */}
                    <div className="relative">
                      <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search kids needing care by tag #, name, breed..."
                        value={kidSearchQuery}
                        onChange={e => setKidSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-[#131F1A] border border-emerald-200/80 dark:border-emerald-800/50 rounded-xl text-xs sm:text-sm text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
                      />
                    </div>

                    {filteredMedicalKids.length === 0 ? (
                      <div className="p-8 sm:p-12 text-center bg-white dark:bg-[#131F1A] rounded-2xl border border-emerald-200/80 dark:border-emerald-800/50 shadow-2xs space-y-2">
                        <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto mb-1" />
                        <p className="font-bold text-sm sm:text-base text-stone-900 dark:text-stone-100">
                          No Kids Requiring Medical Care
                        </p>
                        <p className="text-xs text-stone-500 max-w-md mx-auto">
                          {kidSearchQuery
                            ? `No clinical or flagged kids match "${kidSearchQuery}".`
                            : 'All nursery kids are healthy and active. Only kids in treatment, quarantine, observation, or flagged by staff appear here.'}
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {filteredMedicalKids.map(kid => {
                          const currentWeight = kid.thirty_day_weight_kg || kid.weaning_weight_kg || kid.birth_weight_kg;
                          const kst = (kid.status || 'Observation').toLowerCase();
                          const isCritical = kst === 'critical';
                          const isSick = kst.includes('treatment') || kst.includes('observation') || kst === 'sick';
                          const isQuar = kst === 'quarantine';

                          return (
                            <div
                              key={kid.id}
                              onClick={() => {
                                const cleanTag = kid.kid_tag.replace(/^#+/, '').trim().toUpperCase();
                                const matched = goats.find(g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag);
                                if (matched) {
                                  setFullDetailGoat(matched);
                                } else {
                                   setFullDetailGoat({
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
                                  });
                                }
                              }}
                              className="p-3.5 bg-white dark:bg-[#131F1A] rounded-2xl border border-emerald-200/80 dark:border-emerald-800/50 hover:border-emerald-500/70 shadow-2xs cursor-pointer transition-all flex items-center justify-between gap-3"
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
                                  {kid.status || 'Observation'}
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
        {/* PAGE 3: RECORD (Direct Navigation to Full Module Pages)    */}
        {/* ========================================================= */}
        {activeTab === 'record' && (
          <div>
            {activeRecordAction === null ? (
              /* Dynamic Hero Card + Quick Actions Grid matching image_6230b658.png */
              <div className="space-y-6 animate-in fade-in duration-200">
                <FrontlineHeroBanner
                  farmName={farmName || 'Lula Farm'}
                  userName={vetName}
                  roleBadgeText="Farm Veterinarian"
                  theme="emerald"
                />

                <div className="bg-white dark:bg-[#131F1A] rounded-3xl p-5 sm:p-7 md:p-8 shadow-xs border border-emerald-200/85 dark:border-emerald-800/60">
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
                          onClick={() => handleOpenRecordAction(action.id)}
                          className="flex flex-col items-center text-center group cursor-pointer focus:outline-none transition-transform hover:scale-105 active:scale-95"
                        >
                          <div
                            className={`relative w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-full flex items-center justify-center mb-2.5 transition-all shadow-2xs group-hover:shadow-sm ${action.circleClass}`}
                          >
                            <Icon className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8" />
                            {action.badge > 0 && (
                              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-rose-600 text-white text-[11px] font-extrabold flex items-center justify-center shadow-xs border-2 border-white dark:border-stone-900">
                                {action.badge}
                              </span>
                            )}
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
              /* Full Dedicated Module Page - Responsive on mobile/tablet/desktop with compact inline header navigation */
              <div className="space-y-4">
                <div className="w-full min-w-0 overflow-x-auto -mx-1 sm:mx-0 px-1 sm:px-0">
                  {activeRecordAction === 'health' && (
                    <HealthCareView
                      onNavigate={() => {}}
                      onOpenAddModal={() => {}}
                      initialTab="health_records"
                      initialGoatTag={selectedActionTag || undefined}
                      onBack={handleBackAction}
                    />
                  )}

                  {activeRecordAction === 'quarantine' && (
                    <HealthCareView
                      onNavigate={() => {}}
                      onOpenAddModal={() => {}}
                      initialTab="quarantine"
                      initialGoatTag={selectedActionTag || undefined}
                      onBack={handleBackAction}
                    />
                  )}

                  {activeRecordAction === 'ultrasound' && (
                    <BreedingEstimatorView
                      initialTab="mating_breeding"
                      initialGoatTag={selectedActionTag || undefined}
                      onBack={handleBackAction}
                    />
                  )}

                  {activeRecordAction === 'death' && (
                    <HealthCareView
                      onNavigate={() => {}}
                      onOpenAddModal={() => {}}
                      initialTab="mortality"
                      initialGoatTag={selectedMortalityTag || selectedActionTag || undefined}
                      onBack={handleBackAction}
                    />
                  )}

                  {activeRecordAction === 'vaccination' && (
                    <HealthCareView
                      onNavigate={() => {}}
                      onOpenAddModal={() => {}}
                      initialTab="vaccinations"
                      initialGoatTag={selectedActionTag || undefined}
                      onBack={handleBackAction}
                    />
                  )}

                  {activeRecordAction === 'buck_check' && (
                    <BreedingEstimatorView
                      initialTab="pre_breeding"
                      initialGoatTag={selectedActionTag || undefined}
                      onBack={handleBackAction}
                    />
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-emerald-200/80 dark:border-emerald-800/50">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
                  <Bell className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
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
                  className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer self-start sm:self-auto"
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
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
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
              {pendingDueCount > 0 && (
                <span className="absolute -top-1 -right-2 px-1.5 py-0.2 text-[10px] font-bold rounded-full bg-emerald-600 text-white leading-none">
                  {pendingDueCount}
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

      {/* Record Kidding Modal for Vet */}
      {isKiddingModalOpen && (
        <RecordKiddingModal
          isOpen={isKiddingModalOpen}
          onClose={() => setIsKiddingModalOpen(false)}
          breedingRecord={kiddingBreedingRecord}
          onSuccess={() => {
            setIsKiddingModalOpen(false);
            showToast('Newborn kids recorded and added to nursery', 'success');
          }}
        />
      )}

      {/* Global Animal Record Detail Modal for Vet (Exact same profile & weigh-in view as owners) */}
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
