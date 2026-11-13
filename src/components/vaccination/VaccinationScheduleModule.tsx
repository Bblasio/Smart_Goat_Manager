import React, { useState, useMemo, useEffect } from 'react';
import {
  Syringe,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Users,
  Search,
  Filter,
  ChevronRight,
  ChevronLeft,
  X,
  Tag,
  Clock,
  Trash2,
  Check,
  Package,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';
import { useFarm } from '../../context/FarmContext';
import { useToast } from '../../context/ToastContext';
import { useActionLoading } from '../../context/ActionLoadingContext';
import { VaccinationEvent } from '../../types';
import {
  getSoldOrDeadIdentifiers,
  isIdentifierSoldOrDead,
  getAnimalExitDateMap,
  normalizeAnimalKey,
} from '../../utils/healthMetricsHelper';

interface VaccinationScheduleModuleProps {
  onNavigateToTasks?: () => void;
  onNavigateToRecords?: () => void;
  onBack?: () => void;
  initialGoatTag?: string;
}

export const VaccinationScheduleModule: React.FC<VaccinationScheduleModuleProps> = ({
  onNavigateToTasks,
  onNavigateToRecords,
  onBack,
  initialGoatTag,
}) => {
  const {
    goats,
    sales,
    mortalities,
    kidGrowthRecords,
    user,
    activeStaffUser,
    activeRole,
    vaccinationEvents,
    addVaccinationEvent,
    updateVaccinationEvent,
    deleteVaccinationEvent,
    medications,
    consumeMedication,
  } = useFarm();
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();

  // Clean local storage of any obsolete mock or bridged records
  useEffect(() => {
    try {
      localStorage.removeItem('sgm_vaccination_events_v2');
      localStorage.removeItem('sgm_vaccination_events');
    } catch {}
  }, []);

  // Events come directly from Firebase Realtime Database via FarmContext
  const events = vaccinationEvents;

  // Primary Tab: Schedules vs Completed History
  const [vaccinationSubTab, setVaccinationSubTab] = useState<'schedules' | 'history'>('schedules');

  // Filtering & Pagination State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Scheduled' | 'Completed' | 'Overdue'>('All');
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [scopeFilter, setScopeFilter] = useState<string>('all');

  // Modal States
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [selectedEventForView, setSelectedEventForView] = useState<VaccinationEvent | null>(null);

  // Simplified Schedule Form State (Focused strictly on planning and herd scope)
  // Simplified Schedule Form State (Focused strictly on planning and herd scope)
  const [formVaccine, setFormVaccine] = useState('CD/T Booster');
  const [formCustomVaccine, setFormCustomVaccine] = useState('');
  const [formScope, setFormScope] = useState<'all' | 'breeding_does' | 'kids' | 'bucks' | 'group' | 'individual'>('group');
  const [formScheduledDate, setFormScheduledDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [formInitialStatus, setFormInitialStatus] = useState<'Scheduled' | 'Completed'>('Scheduled');
  const [formNotes, setFormNotes] = useState('');
  const [formSelectedGoats, setFormSelectedGoats] = useState<string[]>([]);
  const [formTargetGroup, setFormTargetGroup] = useState('A');
  const [animalSearchInModal, setAnimalSearchInModal] = useState('');

  // Actual Administration Modal State (Retrieves details & batch from medical inventory)
  const [isRecordAdminModalOpen, setIsRecordAdminModalOpen] = useState(false);
  const [eventToAdminister, setEventToAdminister] = useState<VaccinationEvent | null>(null);
  const [adminUseStoreMed, setAdminUseStoreMed] = useState<boolean>(true);
  const [adminManualVaccineName, setAdminManualVaccineName] = useState<string>('');
  const [adminInventoryId, setAdminInventoryId] = useState<string>('');
  const [adminManufacturer, setAdminManufacturer] = useState<string>('');
  const [adminBatchNumber, setAdminBatchNumber] = useState<string>('');
  const [adminExpiryDate, setAdminExpiryDate] = useState<string>('');
  const [adminDose, setAdminDose] = useState<string>('2 ml SQ');
  const [adminRoute, setAdminRoute] = useState<string>('Subcutaneous (SQ)');
  const [adminAdministrator, setAdminAdministrator] = useState<string>('');
  const [adminDate, setAdminDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [adminDeductStock, setAdminDeductStock] = useState<boolean>(true);
  const [adminDeductAmount, setAdminDeductAmount] = useState<number>(1);

  const soldOrDeadIds = useMemo(
    () => getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords),
    [goats, sales, mortalities, kidGrowthRecords]
  );

  const exitDateMap = useMemo(
    () => getAnimalExitDateMap(goats, sales, mortalities),
    [goats, sales, mortalities]
  );

  const isGoatAliveOnFarm = (g: typeof goats[0]): boolean => {
    const st = (g.status || 'Active').trim().toLowerCase();
    if (st === 'dead' || st === 'deceased' || st === 'sold' || st === 'awaiting vet') return false;
    if (g.awaiting_vet_confirmation || g.death_date) return false;
    if (isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) || isIdentifierSoldOrDead(g.id, soldOrDeadIds)) return false;
    return true;
  };

  // Real herd counts (strictly from living goats on farm)
  const activeGoatsOnFarm = useMemo(() => {
    return goats.filter(isGoatAliveOnFarm);
  }, [goats, soldOrDeadIds]);

  const totalHerdCount = activeGoatsOnFarm.length;

  const flaggedGoats = useMemo(() => {
    return activeGoatsOnFarm.filter(g => g.status === 'Quarantine');
  }, [activeGoatsOnFarm]);

  const flaggedCount = flaggedGoats.length;

  // Distinct groups present across farm goats
  const distinctGroups = useMemo(() => {
    const set = new Set<string>();
    activeGoatsOnFarm.forEach(g => {
      if (g.group) {
        const clean = g.group.replace(/^GROUP\s*/i, '').trim();
        if (clean) set.add(clean.toUpperCase());
      }
    });
    if (set.size === 0) {
      return ['A', 'B', 'C', 'D'];
    }
    return Array.from(set).sort();
  }, [activeGoatsOnFarm]);

  // Candidate goats strictly matching the selected scope
  const scopeCandidateGoats = useMemo(() => {
    switch (formScope) {
      case 'group': {
        const target = (formTargetGroup || distinctGroups[0] || 'A').toUpperCase().replace(/^GROUP\s*/i, '');
        return activeGoatsOnFarm.filter(g => {
          const gGrp = (g.group || 'A').toUpperCase().trim().replace(/^GROUP\s*/i, '');
          return gGrp === target;
        });
      }
      case 'all': {
        return activeGoatsOnFarm;
      }
      case 'kids': {
        return activeGoatsOnFarm.filter(g => {
          const grp = (g.group || '').toLowerCase();
          const name = (g.name || '').toLowerCase();
          const breed = (g.breed || '').toLowerCase();
          const isYoung = g.dob ? (Date.now() - new Date(g.dob).getTime()) < 180 * 86400000 : false;
          return grp.includes('kid') || grp.includes('nursery') || name.includes('kid') || breed.includes('kid') || isYoung;
        });
      }
      case 'bucks': {
        return activeGoatsOnFarm.filter(g => g.gender === 'Male');
      }
      case 'breeding_does': {
        return activeGoatsOnFarm.filter(g => g.gender === 'Female');
      }
      case 'individual': {
        return activeGoatsOnFarm;
      }
      default:
        return activeGoatsOnFarm;
    }
  }, [formScope, formTargetGroup, distinctGroups, activeGoatsOnFarm]);

  // Filtered candidate goats for display in modal search
  const displayedScopeGoats = useMemo(() => {
    if (!animalSearchInModal.trim()) return scopeCandidateGoats;
    const q = animalSearchInModal.toLowerCase().trim();
    return scopeCandidateGoats.filter(
      g =>
        g.tag_number.toLowerCase().includes(q) ||
        (g.name || '').toLowerCase().includes(q) ||
        (g.breed || '').toLowerCase().includes(q) ||
        (g.group || '').toLowerCase().includes(q)
    );
  }, [scopeCandidateGoats, animalSearchInModal]);

  // Real eligible count dynamically calculated based on selected scope and checked goats
  const eligibleCount = scopeCandidateGoats.filter(g => formSelectedGoats.includes(g.tag_number)).length;

  // Preselect specific animal when navigated with initialGoatTag
  useEffect(() => {
    if (!initialGoatTag) return;
    const clean = initialGoatTag.replace(/^#+/, '').trim().toUpperCase();
    const matched = activeGoatsOnFarm.find(
      g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === clean
    );
    const resolvedTag = matched ? matched.tag_number : initialGoatTag.replace(/^#+/, '').trim();
    if (resolvedTag) {
      setFormScope('individual');
      setFormSelectedGoats([resolvedTag]);
      setFormInitialStatus('Completed');
      setIsScheduleModalOpen(true);
    }
  }, [initialGoatTag, activeGoatsOnFarm]);

  // Pre-populate / synchronize selected animals when scope or group changes
  useEffect(() => {
    if (!isScheduleModalOpen) return;
    if (formScope === 'individual') {
      if (formSelectedGoats.length === 0 && scopeCandidateGoats.length > 0 && !initialGoatTag) {
        setFormSelectedGoats([scopeCandidateGoats[0].tag_number]);
      }
    } else {
      setFormSelectedGoats(scopeCandidateGoats.map(g => g.tag_number));
    }
  }, [formScope, formTargetGroup, scopeCandidateGoats, isScheduleModalOpen, initialGoatTag]);

  // Helper to resolve candidate goats for past or current events
  const getCandidateGoatsForEvent = (evt: VaccinationEvent) => {
    switch (evt.scope) {
      case 'group': {
        const grp = (evt.target_group || (evt.target_label?.match(/Group\s*([A-Za-z0-9_-]+)/i)?.[1]) || 'A').toUpperCase().replace(/^GROUP\s*/i, '');
        const matched = activeGoatsOnFarm.filter(g => {
          const gGrp = (g.group || 'A').toUpperCase().trim().replace(/^GROUP\s*/i, '');
          return gGrp === grp;
        });
        return matched.length > 0 ? matched : activeGoatsOnFarm.filter(g => (g.group || 'A').toUpperCase() === 'A');
      }
      case 'all':
        return activeGoatsOnFarm;
      case 'kids':
        return activeGoatsOnFarm.filter(g => {
          const grp = (g.group || '').toLowerCase();
          const name = (g.name || '').toLowerCase();
          const breed = (g.breed || '').toLowerCase();
          const isYoung = g.dob ? (Date.now() - new Date(g.dob).getTime()) < 180 * 86400000 : false;
          return grp.includes('kid') || grp.includes('nursery') || name.includes('kid') || breed.includes('kid') || isYoung;
        });
      case 'bucks':
        return activeGoatsOnFarm.filter(g => g.gender === 'Male');
      case 'breeding_does':
        return activeGoatsOnFarm.filter(g => g.gender === 'Female');
      case 'individual':
        return activeGoatsOnFarm.slice(0, 1);
      default:
        return activeGoatsOnFarm;
    }
  };

  const getEventAnimalInfo = (evt: VaccinationEvent) => {
    const rawCount = Number(evt.animal_count) || 0;
    const rawIds = Array.isArray(evt.goat_ids) ? evt.goat_ids : [];
    const statusMap = evt.individual_statuses || {};
    const statusKeys = Object.keys(statusMap);
    const evtDateStr = (evt.administration_date || evt.date || '').split('T')[0];

    const findGoatByIdentifier = (identifier: string) => {
      const clean = normalizeAnimalKey(identifier);
      return goats.find(
        g => normalizeAnimalKey(g.tag_number) === clean || g.id === identifier || normalizeAnimalKey(g.id) === clean
      );
    };

    const isTagEligibleForEvent = (identifier: string): boolean => {
      const clean = normalizeAnimalKey(identifier);
      const matchedGoat = findGoatByIdentifier(identifier);
      const exited =
        isIdentifierSoldOrDead(identifier, soldOrDeadIds) ||
        (matchedGoat ? !isGoatAliveOnFarm(matchedGoat) : false);

      if (!exited) return true;

      // For Scheduled or Overdue events, sold/dead/awaiting-vet animals must immediately stop being counted
      if (evt.status !== 'Completed') return false;

      // For Completed events, exclude if animal exited strictly before the vaccination event date
      const exitDate = exitDateMap.get(clean) || (matchedGoat?.death_date ? matchedGoat.death_date.split('T')[0] : undefined);
      if (!exitDate) return false;
      if (evtDateStr && exitDate < evtDateStr) return false;
      return true;
    };

    // 1. Explicit goat IDs stored
    if (rawIds.length > 0) {
      const eligibleIds = rawIds.filter(isTagEligibleForEvent);
      const matched = eligibleIds.map(tag => {
        const found = findGoatByIdentifier(tag);
        return found || { id: tag, tag_number: tag, breed: 'Goat', gender: 'Female' as const, group: evt.target_group || 'A', status: 'Active' as const };
      });
      const eligibleAdministeredCount = eligibleIds.filter(tag => statusMap[tag] === 'Administered').length;
      const count = evt.status === 'Completed' && eligibleAdministeredCount > 0 ? eligibleAdministeredCount : matched.length;
      return { count, enrolledGoats: matched };
    }

    // 2. Individual statuses recorded
    if (statusKeys.length > 0) {
      const eligibleKeys = statusKeys.filter(isTagEligibleForEvent);
      const matched = eligibleKeys.map(tag => {
        const found = findGoatByIdentifier(tag);
        return found || { id: tag, tag_number: tag, breed: 'Goat', gender: 'Female' as const, group: evt.target_group || 'A', status: 'Active' as const };
      });
      const eligibleAdministeredCount = eligibleKeys.filter(tag => statusMap[tag] === 'Administered').length;
      const count = evt.status === 'Completed' && eligibleAdministeredCount > 0 ? eligibleAdministeredCount : matched.length;
      return { count, enrolledGoats: matched };
    }

    // 3. Animal count > 0 without explicit IDs (derive strictly from currently living candidates)
    const candidates = getCandidateGoatsForEvent(evt);
    if (rawCount > 0) {
      const slice = candidates.slice(0, rawCount);
      return { count: slice.length, enrolledGoats: slice };
    }

    // 4. Legacy records with animal_count === 0
    return { count: candidates.length, enrolledGoats: candidates };
  };

  const getScopeBadge = (evt: VaccinationEvent) => {
    if (evt.target_label && !evt.target_label.toLowerCase().includes('entire herd') && evt.target_label !== 'Group') {
      return evt.target_label;
    }
    switch (evt.scope) {
      case 'group':
        return evt.target_group ? `Group ${evt.target_group.replace(/^GROUP\s*/i, '')}` : (evt.target_label || 'Group');
      case 'all':
        return 'All Herds';
      case 'kids':
        return 'Kids';
      case 'bucks':
        return 'Bucks';
      case 'breeding_does':
        return 'Breeding Does';
      case 'individual':
        return evt.target_label || 'Individual Goat';
      default:
        return evt.target_label || 'All Herds';
    }
  };

  // Available vaccines in medical inventory
  const inventoryVaccines = useMemo(() => {
    return medications.filter(m => m.category === 'Vaccine' || m.name.toLowerCase().includes('vaccin'));
  }, [medications]);

  // Real Metric 1: Upcoming (Scheduled and date >= today)
  const upcomingCount = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return events.filter(e => e.status === 'Scheduled' && e.date >= today).length;
  }, [events]);

  // Real Metric 2: Due Today
  const dueTodayCount = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return events.filter(e => e.date === today && e.status === 'Scheduled').length;
  }, [events]);

  // Real Metric 3: Completed This Month
  const completedThisMonthCount = useMemo(() => {
    const now = new Date();
    const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const compEvents = events.filter(
      e => e.status === 'Completed' && (e.administration_date?.startsWith(currentYearMonth) || e.date.startsWith(currentYearMonth))
    );
    return compEvents.reduce((acc, ev) => acc + (getEventAnimalInfo(ev).count), 0);
  }, [events, activeGoatsOnFarm]);

  // Split into schedules (Scheduled, Overdue) vs history (Completed)
  const scheduledEventsList = useMemo(() => {
    return events.filter(e => e.status !== 'Completed');
  }, [events]);

  const completedEventsList = useMemo(() => {
    return events.filter(e => e.status === 'Completed');
  }, [events]);

  // Filtered list of events for the active tab (Schedules vs Completed History)
  const filteredEvents = useMemo(() => {
    const baseList = vaccinationSubTab === 'schedules' ? scheduledEventsList : completedEventsList;

    return baseList.filter(evt => {
      // Status filter
      if (statusFilter !== 'All' && evt.status !== statusFilter) {
        return false;
      }
      // Scope filter
      if (scopeFilter !== 'all' && evt.scope !== scopeFilter) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesVaccine = evt.vaccine_name.toLowerCase().includes(q);
        const matchesTarget = (evt.target_label || '').toLowerCase().includes(q) || (evt.target_group || '').toLowerCase().includes(q);
        const matchesGoat = evt.goat_ids?.some(id => id.toLowerCase().includes(q));
        const matchesBatch = (evt.batch_number || '').toLowerCase().includes(q);
        const matchesAdmin = (evt.administrator || '').toLowerCase().includes(q);
        if (!matchesVaccine && !matchesTarget && !matchesGoat && !matchesBatch && !matchesAdmin) {
          return false;
        }
      }
      return true;
    });
  }, [vaccinationSubTab, scheduledEventsList, completedEventsList, statusFilter, scopeFilter, searchQuery]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredEvents.length);
  const paginatedEvents = filteredEvents.slice(startIndex, endIndex);

  // Reset page when filters or subtab change
  useEffect(() => {
    setCurrentPage(1);
  }, [vaccinationSubTab, searchQuery, statusFilter, scopeFilter, pageSize]);

  // Open "Schedule Vaccination" form (Planning stage)
  const handleOpenScheduleModal = (mode: 'default' | 'mass_herd' = 'default') => {
    const today = new Date().toISOString().split('T')[0];
    const initialGrp = distinctGroups[0] || 'A';
    if (mode === 'mass_herd') {
      setFormVaccine('PPR Vaccine');
      setFormScope('all');
      setFormScheduledDate(today);
      setFormInitialStatus('Scheduled');
      setFormNotes('');
    } else {
      setFormVaccine('CD/T Booster');
      setFormScope('group');
      setFormScheduledDate(today);
      setFormInitialStatus('Scheduled');
      setFormNotes('');
    }
    setFormCustomVaccine('');
    setFormTargetGroup(initialGrp);
    setAnimalSearchInModal('');
    setIsScheduleModalOpen(true);
  };

  // Submit and save vaccination event directly to Realtime Database
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalVaccine = formVaccine === 'Custom' ? formCustomVaccine.trim() : formVaccine;
    if (!finalVaccine) {
      showToast('Please specify a vaccine or protocol name.', 'error');
      return;
    }

    const selectedGoats = scopeCandidateGoats.filter(g => formSelectedGoats.includes(g.tag_number));
    if (selectedGoats.length === 0) {
      showToast('Please select at least 1 animal under this scope to vaccinate.', 'error');
      return;
    }

    const enrolledTags = selectedGoats.map(g => g.tag_number);
    const today = new Date().toISOString().split('T')[0];
    const isCompleted = formInitialStatus === 'Completed';
    const eventStatus: 'Scheduled' | 'Completed' | 'Overdue' = isCompleted
      ? 'Completed'
      : (formScheduledDate < today ? 'Overdue' : 'Scheduled');

    let targetLabel = 'All Herds';
    if (formScope === 'group') {
      const grp = (formTargetGroup || distinctGroups[0] || 'A').replace(/^GROUP\s*/i, '');
      targetLabel = `Group ${grp}`;
    } else if (formScope === 'all') {
      targetLabel = 'All Herds';
    } else if (formScope === 'kids') {
      targetLabel = 'Kids';
    } else if (formScope === 'bucks') {
      targetLabel = 'Bucks';
    } else if (formScope === 'breeding_does') {
      targetLabel = 'Breeding Does';
    } else if (formScope === 'individual') {
      targetLabel = enrolledTags.length === 1 ? `Goat #${enrolledTags[0]}` : `Individual (${enrolledTags.length} goats)`;
    }

    const indStatuses: Record<string, 'Administered' | 'Pending' | 'Flagged'> = {};
    enrolledTags.forEach(tag => {
      indStatuses[tag] = isCompleted ? 'Administered' : 'Pending';
    });

    const currentAdminName = activeStaffUser?.full_name || user?.owner_name || user?.manager_name || 'Farm Veterinarian';

    try {
      await runWithLoading(
        async () => {
          await addVaccinationEvent({
            date: formScheduledDate,
            vaccine_name: finalVaccine,
            protocol: `${finalVaccine} Immunization Protocol`,
            scope: formScope,
            target_label: targetLabel,
            target_group: formScope === 'group' ? (formTargetGroup || distinctGroups[0] || 'A') : undefined,
            animal_count: enrolledTags.length,
            goat_ids: enrolledTags,
            status: eventStatus,
            notes: formNotes.trim() || undefined,
            administration_date: isCompleted ? formScheduledDate : undefined,
            individual_statuses: indStatuses,
            administrator: isCompleted ? currentAdminName : undefined,
          });
        },
        `Saving ${eventStatus.toLowerCase()} vaccination "${finalVaccine}"...`,
        'Syncing schedule to Realtime Database'
      );

      showToast(`Vaccination saved for "${finalVaccine}" (${targetLabel} - ${enrolledTags.length} goats)!`, 'success');
      setIsScheduleModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save vaccination event.', 'error');
    }
  };

  // Open "Record Actual Vaccination" Modal (Linking to Medical Inventory)
  const handleOpenRecordAdminModal = (event: VaccinationEvent) => {
    setEventToAdminister(event);

    // Try finding matching vaccine in medical inventory
    const matchingMed =
      medications.find(
        m =>
          (m.category === 'Vaccine' || m.name.toLowerCase().includes('vaccin')) &&
          (m.name.toLowerCase().includes(event.vaccine_name.toLowerCase()) ||
            event.vaccine_name.toLowerCase().includes(m.name.toLowerCase()))
      ) ||
      medications.find(m => m.category === 'Vaccine') ||
      null;

    if (matchingMed) {
      setAdminInventoryId(matchingMed.id);
      setAdminManufacturer(matchingMed.supplier || 'Standard Pharmaceutical');
      setAdminBatchNumber(matchingMed.batch_number || '');
      setAdminExpiryDate(matchingMed.expiry_date || '');
    } else {
      setAdminInventoryId('');
      setAdminManufacturer(event.manufacturer || '');
      setAdminBatchNumber(event.batch_number || '');
      setAdminExpiryDate(event.expiry_date || '');
    }

    setAdminDose(event.dose || '2 ml SQ');
    const userName = user?.owner_name || user?.manager_name;
    setAdminAdministrator(event.administrator || (userName ? `${userName} (Farm Team)` : 'Farm Veterinarian'));
    setAdminDate(new Date().toISOString().split('T')[0]);
    setAdminNotes(event.notes || '');
    setAdminDeductStock(true);
    const liveCount = getEventAnimalInfo(event).count;
    setAdminDeductAmount(liveCount > 0 ? liveCount : 1);
    setIsRecordAdminModalOpen(true);
  };

  // Handle Inventory product selection in Administration modal
  const handleInventorySelectChange = (medId: string) => {
    setAdminInventoryId(medId);
    if (!medId) return;

    const med = medications.find(m => m.id === medId);
    if (med) {
      if (med.supplier) setAdminManufacturer(med.supplier);
      if (med.batch_number) setAdminBatchNumber(med.batch_number);
      if (med.expiry_date) setAdminExpiryDate(med.expiry_date);
    }
  };

  // Submit Actual Administration & Deduct from Medical Inventory
  const handleSaveActualAdministration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventToAdminister) return;

    const selectedMed = medications.find(m => m.id === adminInventoryId);
    const today = new Date().toISOString().split('T')[0];

    try {
      await runWithLoading(
        async () => {
          const liveInfo = getEventAnimalInfo(eventToAdminister);
          const livingTags = liveInfo.enrolledGoats.map(g => g.tag_number);

          // 1. Deduct quantity used from Medical Inventory if requested
          if (adminDeductStock && adminInventoryId && selectedMed) {
            const deductQty = Number(adminDeductAmount) || 1;
            await consumeMedication(
              adminInventoryId,
              deductQty,
              undefined,
              `Vaccination administration: ${eventToAdminister.vaccine_name} for ${livingTags.length} animals (${eventToAdminister.target_label})`
            );
          }

          // 2. Mark only living enrolled animals as administered (exclude any sold/dead goats)
          const updatedStatuses: Record<string, 'Administered' | 'Pending' | 'Flagged'> = {};
          livingTags.forEach(tag => {
            updatedStatuses[tag] = 'Administered';
          });

          // 3. Update the vaccination event record
          const finalVaccineName =
            !adminUseStoreMed && adminManualVaccineName.trim()
              ? adminManualVaccineName.trim()
              : selectedMed?.name || eventToAdminister.vaccine_name;

          await updateVaccinationEvent(eventToAdminister.id, {
            status: 'Completed',
            vaccine_name: finalVaccineName,
            administration_date: adminDate || today,
            administrator: adminAdministrator.trim() || activeStaffUser?.full_name || 'Veterinary Officer',
            manufacturer: adminManufacturer.trim() || (selectedMed?.supplier || undefined),
            batch_number: adminBatchNumber.trim() || (selectedMed?.batch_number || undefined),
            expiry_date: adminExpiryDate || (selectedMed?.expiry_date || undefined),
            dose: adminDose,
            route: adminRoute,
            notes: adminNotes.trim() || undefined,
            goat_ids: livingTags,
            animal_count: livingTags.length,
            individual_statuses: updatedStatuses,
          });
        },
        `Recording vaccination administration for ${eventToAdminister.vaccine_name}...`,
        'Updating animal health record and deducting inventory in Realtime Database'
      );

      // Update selectedEventForView if currently open
      if (selectedEventForView && selectedEventForView.id === eventToAdminister.id) {
        const liveInfo = getEventAnimalInfo(eventToAdminister);
        const livingTags = liveInfo.enrolledGoats.map(g => g.tag_number);
        const updatedStatuses: Record<string, 'Administered' | 'Pending' | 'Flagged'> = {};
        livingTags.forEach(tag => {
          updatedStatuses[tag] = 'Administered';
        });
        setSelectedEventForView({
          ...selectedEventForView,
          status: 'Completed',
          administration_date: adminDate || today,
          administrator: adminAdministrator.trim() || 'Farm Veterinarian',
          manufacturer: adminManufacturer.trim() || (selectedMed?.supplier || undefined),
          batch_number: adminBatchNumber.trim() || (selectedMed?.batch_number || undefined),
          expiry_date: adminExpiryDate || (selectedMed?.expiry_date || undefined),
          dose: adminDose,
          route: adminRoute,
          notes: adminNotes.trim() || undefined,
          goat_ids: livingTags,
          animal_count: livingTags.length,
          individual_statuses: updatedStatuses,
        });
      }

      showToast(
        adminDeductStock && selectedMed
          ? `Vaccination recorded! Administered to ${getEventAnimalInfo(eventToAdminister).count} animals & deducted ${adminDeductAmount} ${selectedMed.unit} from ${selectedMed.name}.`
          : `Vaccination successfully recorded as Completed!`,
        'success'
      );
      setIsRecordAdminModalOpen(false);
      setEventToAdminister(null);
    } catch (err: any) {
      showToast(err?.message || 'Failed to record vaccination administration.', 'error');
    }
  };

  // Toggle single goat administration in view modal
  const handleToggleIndividualStatus = async (goatTag: string) => {
    if (!selectedEventForView) return;
    const current = selectedEventForView.individual_statuses?.[goatTag] || 'Pending';
    const nextStatus = current === 'Administered' ? 'Pending' : 'Administered';

    const nextStatuses: Record<string, 'Administered' | 'Pending' | 'Flagged'> = {
      ...(selectedEventForView.individual_statuses || {}),
      [goatTag]: nextStatus as 'Administered' | 'Pending',
    };

    const totalCount = Object.keys(nextStatuses).length;
    const administeredCount = Object.values(nextStatuses).filter(s => s === 'Administered').length;
    const allAdministered = totalCount > 0 && administeredCount === totalCount;
    const newStatus = allAdministered ? 'Completed' : (selectedEventForView.status === 'Completed' ? 'Scheduled' : selectedEventForView.status);

    const updatedEvent: VaccinationEvent = {
      ...selectedEventForView,
      status: newStatus,
      individual_statuses: nextStatuses,
    };

    setSelectedEventForView(updatedEvent);
    await updateVaccinationEvent(selectedEventForView.id, {
      status: newStatus,
      individual_statuses: nextStatuses,
    });
    showToast(`Updated status for ${goatTag} to ${nextStatus}.`, 'success');
  };

  // Quick mark full event completed
  const handleMarkEventCompleted = async (evtId: string) => {
    const today = new Date().toISOString().split('T')[0];
    const targetEvt = events.find(e => e.id === evtId) || selectedEventForView;
    if (!targetEvt) return;

    const livingTags = getEventAnimalInfo(targetEvt).enrolledGoats.map(g => g.tag_number);
    const updatedStatuses: Record<string, 'Administered' | 'Pending' | 'Flagged'> = {};
    livingTags.forEach(tag => {
      updatedStatuses[tag] = 'Administered';
    });

    try {
      await runWithLoading(
        async () => {
          await updateVaccinationEvent(evtId, {
            status: 'Completed',
            administration_date: today,
            goat_ids: livingTags,
            animal_count: livingTags.length,
            individual_statuses: updatedStatuses,
          });
        },
        'Marking vaccination as completed...',
        'Updating animal administration statuses in Realtime Database'
      );

      if (selectedEventForView && selectedEventForView.id === evtId) {
        setSelectedEventForView({
          ...selectedEventForView,
          status: 'Completed',
          administration_date: today,
          goat_ids: livingTags,
          animal_count: livingTags.length,
          individual_statuses: updatedStatuses,
        });
      }

      showToast('Vaccination event marked as Completed for entire herd!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to complete vaccination.', 'error');
    }
  };

  // Delete event
  const handleDeleteEvent = async (evtId: string) => {
    try {
      await runWithLoading(
        () => deleteVaccinationEvent(evtId),
        'Deleting vaccination event...',
        'Removing event from Realtime Database'
      );
      if (selectedEventForView?.id === evtId) {
        setSelectedEventForView(null);
      }
      showToast('Vaccination event deleted.', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete vaccination event.', 'error');
    }
  };

  // Selected med in admin modal
  const selectedAdminMed = useMemo(() => {
    return medications.find(m => m.id === adminInventoryId);
  }, [medications, adminInventoryId]);

  return (
    <div className="space-y-6">
      {onBack && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="p-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition-colors shadow-2xs cursor-pointer shrink-0 inline-flex items-center justify-center"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-white tracking-tight">
              Vaccination Schedules
            </h2>
            <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-0.5">
              Herd immunization plans and administration history.
            </p>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. TOP CARDS: 3 HERO METRICS CARDS (Hidden on Vet side to keep clean)     */}
      {/* ========================================================================= */}
      {activeRole !== 'Vet' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Card 1: Upcoming Vaccinations */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block">
                Upcoming
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 font-mono">
                  {upcomingCount}
                </span>
                <span className="text-xs text-stone-500 dark:text-stone-400">scheduled</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
          </div>

          {/* Card 2: Due Today */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block">
                Due Today
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 font-mono">
                  {dueTodayCount}
                </span>
                <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">pending today</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-100 dark:border-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>

          {/* Card 3: Completed This Month */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block">
                Completed (Month)
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-stone-100 font-mono">
                  {completedThisMonthCount}
                </span>
                <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">animals immunized</span>
              </div>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. MAIN SECTION: SUBTABS + SEARCH + TABLE                                 */}
      {/* ========================================================================= */}
      <div className="bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 rounded-3xl shadow-xs overflow-hidden">
        {/* Subtabs Bar: Schedules vs Completed History */}
        <div className="p-3.5 sm:p-4 bg-emerald-50/60 dark:bg-emerald-950/35 border-b border-emerald-200/80 dark:border-emerald-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setVaccinationSubTab('schedules');
                setStatusFilter('All');
              }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                vaccinationSubTab === 'schedules'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 border border-emerald-200/80 dark:border-emerald-800/50 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Schedules</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                vaccinationSubTab === 'schedules'
                  ? 'bg-white/20 text-white'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
              }`}>
                {scheduledEventsList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setVaccinationSubTab('history');
                setStatusFilter('All');
              }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                vaccinationSubTab === 'history'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white dark:bg-stone-900 text-stone-600 dark:text-stone-300 border border-emerald-200/80 dark:border-emerald-800/50 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>History</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                vaccinationSubTab === 'history'
                  ? 'bg-white/20 text-white'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
              }`}>
                {completedEventsList.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              id="btn-schedule-vaccination"
              onClick={() => handleOpenScheduleModal('default')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Schedule Vaccination</span>
            </button>

            {vaccinationSubTab === 'schedules' && (
              <button
                type="button"
                id="btn-vaccinate-herd"
                onClick={() => handleOpenScheduleModal('mass_herd')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
                <span className="hidden sm:inline">All Herds</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="p-3 sm:p-4 border-b border-emerald-200/70 dark:border-emerald-800/50 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <input
              type="text"
              placeholder={vaccinationSubTab === 'schedules' ? "Search schedules by vaccine, group or tag..." : "Search completed history by vaccine, tag, examiner..."}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            />
            <Search className="w-4 h-4 text-emerald-600/70 dark:text-emerald-400/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Filter Toggle */}
            <button
              type="button"
              onClick={() => setIsFilterPanelOpen(prev => !prev)}
              className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                isFilterPanelOpen || scopeFilter !== 'all'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700'
                  : 'bg-stone-50 dark:bg-stone-850 border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
              }`}
            >
              <Filter className="w-4 h-4" />
              <span className="hidden sm:inline">Scope</span>
              {scopeFilter !== 'all' && (
                <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400" />
              )}
            </button>

            {/* Status Filter (only shown on schedules tab) */}
            {vaccinationSubTab === 'schedules' && (
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as any)}
                className="px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="All">All Schedules</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Overdue">Overdue</option>
              </select>
            )}
          </div>
        </div>

        {/* Collapsible Filter Panel */}
        {isFilterPanelOpen && (
          <div className="p-4 bg-stone-50/80 dark:bg-stone-850/60 border-b border-stone-200 dark:border-stone-800 flex items-center gap-3 flex-wrap text-xs text-stone-600 dark:text-stone-300 animate-in fade-in duration-150">
            <span className="font-semibold text-stone-700 dark:text-stone-400">Filter Scope:</span>
            {['all', 'group', 'individual', 'breeding_does', 'kids', 'bucks'].map(sc => (
              <button
                key={sc}
                type="button"
                onClick={() => setScopeFilter(sc)}
                className={`px-3 py-1 rounded-lg border capitalize cursor-pointer transition-colors ${
                  scopeFilter === sc
                    ? 'bg-[#0F6E56] dark:bg-emerald-600 text-white border-transparent font-bold shadow-2xs'
                    : 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {sc === 'all' ? 'All Targets' : sc.replace('_', ' ')}
              </button>
            ))}
            {scopeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setScopeFilter('all')}
                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 underline ml-2 cursor-pointer"
              >
                Reset Scope
              </button>
            )}
          </div>
        )}

        {/* Mobile Card View (Matches Goat List Design - No Horizontal Scrolling) */}
        <div className="block md:hidden p-3.5 space-y-2.5">
          {paginatedEvents.length === 0 ? (
            <div className="py-10 text-center text-stone-400 dark:text-stone-500">
              <Syringe className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto mb-2" />
              <p className="font-medium text-stone-700 dark:text-stone-300 text-xs">
                {vaccinationSubTab === 'history' ? 'No completed vaccination history found' : 'No upcoming vaccination schedules found'}
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
                {vaccinationSubTab === 'history'
                  ? 'Administer scheduled vaccines to populate your completed immunization log.'
                  : 'Click Schedule Vaccination above to plan your next herd immunization protocol.'}
              </p>
            </div>
          ) : (
            paginatedEvents.map(evt => (
              <div
                key={evt.id}
                className="p-3.5 bg-white dark:bg-stone-900 rounded-2xl border border-stone-200 dark:border-stone-800 shadow-2xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                      {evt.vaccine_name}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300">
                        {getScopeBadge(evt)}
                      </span>
                      <span className="text-xs text-stone-500 font-mono">
                        {getEventAnimalInfo(evt).count} goats
                      </span>
                    </div>
                  </div>

                  {/* Status Badge */}
                  {evt.status === 'Completed' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Completed</span>
                    </span>
                  )}
                  {evt.status === 'Scheduled' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800/70 shrink-0">
                      <Clock className="w-3 h-3" />
                      <span>Scheduled</span>
                    </span>
                  )}
                  {evt.status === 'Overdue' && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60 shrink-0">
                      <AlertTriangle className="w-3 h-3" />
                      <span>Overdue</span>
                    </span>
                  )}
                </div>

                {evt.protocol && (
                  <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2">
                    {evt.protocol}
                  </p>
                )}

                <div className="flex items-center justify-between text-xs text-stone-500 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <div className="flex items-center gap-1 font-mono text-xs text-stone-700 dark:text-stone-300">
                    <Calendar className="w-3.5 h-3.5 text-stone-400" />
                    <span>{evt.date}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {evt.status !== 'Completed' ? (
                      <button
                        type="button"
                        onClick={() => handleOpenRecordAdminModal(evt)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-2xs transition-colors cursor-pointer"
                      >
                        <Syringe className="w-3.5 h-3.5" />
                        <span>Administer</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => setSelectedEventForView(evt)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-stone-700 dark:text-stone-300 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
                    >
                      <span>Details</span>
                      <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop & Tablet Table View */}
        <div className="hidden md:block overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white">
              <tr className="border-b border-[#0B5643] bg-[#0F6E56] text-[11px] font-bold text-white uppercase tracking-wider">
                <th className="py-3 px-4 text-white font-bold">{vaccinationSubTab === 'history' ? 'Date Completed' : 'Scheduled Date'}</th>
                <th className="py-3 px-4 text-white font-bold">Vaccine / Protocol</th>
                <th className="py-3 px-4 text-white font-bold">Target Scope</th>
                <th className="py-3 px-4 text-white font-bold">{vaccinationSubTab === 'history' ? 'Immunized' : 'Eligible Herd'}</th>
                <th className="py-3 px-4 text-white font-bold">{vaccinationSubTab === 'history' ? 'Administrator' : 'Status'}</th>
                <th className="py-3 px-4 text-right text-white font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800">
              {paginatedEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-400 dark:text-stone-500">
                    <Syringe className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto mb-2" />
                    <p className="font-medium text-stone-700 dark:text-stone-300">
                      {vaccinationSubTab === 'history' ? 'No completed vaccination history found' : 'No upcoming vaccination schedules found'}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                      {vaccinationSubTab === 'history'
                        ? 'Administer scheduled vaccines to populate your completed immunization log.'
                        : 'Click Schedule Vaccination above to plan your next herd immunization protocol.'}
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedEvents.map((evt, idx) => (
                  <tr
                    key={evt.id}
                    className={`${idx % 2 === 1 ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'} hover:bg-emerald-50/50 dark:hover:bg-emerald-950/35 transition-colors`}
                  >
                    {/* Date */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-stone-700 dark:text-stone-300 font-mono text-xs">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-stone-400 dark:text-stone-500 shrink-0" />
                        <span>{evt.administration_date || evt.date}</span>
                      </div>
                    </td>

                    {/* Vaccine / Protocol */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-stone-900 dark:text-stone-100">
                        {evt.vaccine_name}
                      </div>
                      {evt.protocol && (
                        <div className="text-[11px] text-stone-400 dark:text-stone-500 truncate max-w-xs">
                          {evt.protocol}
                        </div>
                      )}
                    </td>

                    {/* Target */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-stone-600 dark:text-stone-400">
                      <span>{getScopeBadge(evt)}</span>
                    </td>

                    {/* Animals Count */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-stone-800 dark:text-stone-200 font-mono">
                      <span className="font-semibold">{getEventAnimalInfo(evt).count}</span>
                      <span className="text-stone-400 text-xs ml-1">goats</span>
                    </td>

                    {/* Status Badge or Administrator */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {vaccinationSubTab === 'history' ? (
                        <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                          {evt.administrator || 'Farm Veterinarian'}
                        </span>
                      ) : (
                        <>
                          {evt.status === 'Completed' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Completed</span>
                            </span>
                          )}
                          {evt.status === 'Scheduled' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800/70">
                              <Clock className="w-3 h-3" />
                              <span>Scheduled</span>
                            </span>
                          )}
                          {evt.status === 'Overdue' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                              <AlertTriangle className="w-3 h-3" />
                              <span>Overdue</span>
                            </span>
                          )}
                        </>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {evt.status !== 'Completed' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenRecordAdminModal(evt)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-2xs transition-colors cursor-pointer"
                              title="Record actual vaccination administration and deduct from inventory"
                            >
                              <Syringe className="w-3 h-3" />
                              <span>Administer</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedEventForView(evt)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-stone-700 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
                            >
                              <span>View</span>
                              <ChevronRight className="w-3 h-3 text-stone-400" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSelectedEventForView(evt)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium text-stone-700 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
                          >
                            <span>View Details</span>
                            <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer with Pagination */}
        <div className="p-4 border-t border-stone-200 dark:border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-600 dark:text-stone-400">
          <div className="flex items-center gap-4">
            <span>
              Showing {filteredEvents.length === 0 ? '0' : `${startIndex + 1}–${endIndex}`} of {filteredEvents.length} records
            </span>
            <div className="flex items-center gap-1.5">
              <span>Per page:</span>
              <select
                value={pageSize}
                onChange={e => setPageSize(Number(e.target.value))}
                className="px-2 py-1 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-stone-900 dark:text-stone-100 cursor-pointer"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    currentPage === page
                      ? 'bg-[#0F6E56] dark:bg-emerald-600 text-white shadow-2xs'
                      : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 border border-stone-200 dark:border-stone-700'
                  }`}
                >
                  {page}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. SIMPLIFIED SCHEDULE HERD VACCINATION MODAL                             */}
      {/* Focused strictly on Vaccine/Protocol, Scope, Scheduled Date, Status & Herd */}
      {/* ========================================================================= */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-950/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/90 dark:border-emerald-800/60 rounded-3xl p-6 sm:p-7 shadow-2xl text-stone-900 dark:text-stone-100 max-h-[92vh] overflow-y-auto my-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#0F6E56] dark:bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                  <Calendar className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                    Schedule Herd Vaccination
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Plan upcoming immunization events and track herd eligibility
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsScheduleModalOpen(false)}
                className="p-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} className="space-y-6 text-xs sm:text-sm">
              {/* SECTION 1: PROTOCOL & SCOPE */}
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Vaccine / Protocol */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Vaccine / Protocol <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formVaccine}
                      onChange={e => setFormVaccine(e.target.value)}
                      className="w-full px-3 py-2.5 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer font-medium"
                    >
                      <option value="CD/T Booster">CD/T Booster (Clostridial / Enterotoxemia & Tetanus)</option>
                      <option value="PPR Vaccine">PPR Vaccine (Peste des Petits Ruminants)</option>
                      <option value="Enterotoxemia">Enterotoxemia (Overeating Disease)</option>
                      <option value="FMD Vaccine">FMD Vaccine (Foot-and-Mouth Disease)</option>
                      <option value="CCPP Vaccine">CCPP Vaccine (Contagious Caprine Pleuropneumonia)</option>
                      <option value="Anthrax Vaccine">Anthrax Vaccine</option>
                      <option value="Goat Pox Vaccine">Goat Pox Vaccine</option>
                      <option value="Rabies Vaccine">Rabies Vaccine</option>
                      <option value="Custom">Custom / Other Protocol</option>
                    </select>
                  </div>

                  {/* Vaccination Scope */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Vaccination Scope <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <select
                        value={formScope}
                        onChange={e => setFormScope(e.target.value as any)}
                        className="w-full pl-8 pr-3 py-2.5 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer font-medium"
                      >
                        <option value="group">groups</option>
                        <option value="all">All Herds</option>
                        <option value="kids">kids</option>
                        <option value="bucks">Bucks</option>
                        <option value="breeding_does">breeding does</option>
                        <option value="individual">Indivdual goat</option>
                      </select>
                      <Users className="w-4 h-4 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Custom Vaccine Name input if chosen */}
                {formVaccine === 'Custom' && (
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Custom Vaccine / Protocol Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Orf Vaccine / Caseous Lymphadenitis..."
                      value={formCustomVaccine}
                      onChange={e => setFormCustomVaccine(e.target.value)}
                      className="w-full px-3 py-2.5 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      required
                    />
                  </div>
                )}

                {/* Specific Group / Pen selector */}
                {formScope === 'group' && (
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Target Group <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formTargetGroup || distinctGroups[0] || 'A'}
                      onChange={e => setFormTargetGroup(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold cursor-pointer"
                      required
                    >
                      {distinctGroups.map(grp => {
                        const countInGrp = activeGoatsOnFarm.filter(g => (g.group || 'A').toUpperCase().replace(/^GROUP\s*/i, '') === grp).length;
                        return (
                          <option key={grp} value={grp}>
                            Group {grp} ({countInGrp} animals in paddock)
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                {/* Specific Animals Under Selected Scope (Listing specific animals to vaccinate) */}
                <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="text-xs font-bold text-stone-900 dark:text-stone-100 block">
                        Specific Animals in Scope
                      </span>
                      <span className="text-[11px] text-stone-500 dark:text-stone-400">
                        {formSelectedGoats.length} of {scopeCandidateGoats.length} animals selected for vaccination
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFormSelectedGoats(scopeCandidateGoats.map(g => g.tag_number))}
                        className="px-2.5 py-1 text-[11px] font-semibold text-[#0F6E56] dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition-colors cursor-pointer"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormSelectedGoats([])}
                        className="px-2.5 py-1 text-[11px] font-semibold text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
                      >
                        Deselect All
                      </button>
                    </div>
                  </div>

                  {/* Search box within candidates */}
                  {scopeCandidateGoats.length > 4 && (
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Search animals by tag, name or breed..."
                        value={animalSearchInModal}
                        onChange={e => setAnimalSearchInModal(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      {animalSearchInModal && (
                        <button
                          type="button"
                          onClick={() => setAnimalSearchInModal('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {/* Scrollable Animal List */}
                  <div className="max-h-48 overflow-y-auto space-y-1.5 p-2 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-700">
                    {displayedScopeGoats.length === 0 ? (
                      <div className="py-5 text-center text-xs text-stone-400">
                        {scopeCandidateGoats.length === 0
                          ? `No active animals found for scope: ${formScope.replace('_', ' ')}`
                          : 'No animals matched your search query.'}
                      </div>
                    ) : (
                      displayedScopeGoats.map(g => {
                        const isChecked = formSelectedGoats.includes(g.tag_number);
                        return (
                          <label
                            key={g.id}
                            className={`flex items-center justify-between p-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                              isChecked
                                ? 'bg-white dark:bg-stone-900 border-emerald-300 dark:border-emerald-700 shadow-2xs'
                                : 'bg-stone-100/60 dark:bg-stone-800/60 border-stone-200 dark:border-stone-700/60 opacity-60'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type={formScope === 'individual' ? 'radio' : 'checkbox'}
                                name={formScope === 'individual' ? 'individualGoatRadio' : undefined}
                                checked={isChecked}
                                onChange={e => {
                                  if (formScope === 'individual') {
                                    setFormSelectedGoats([g.tag_number]);
                                  } else {
                                    if (e.target.checked) {
                                      setFormSelectedGoats(prev => [...prev, g.tag_number]);
                                    } else {
                                      setFormSelectedGoats(prev => prev.filter(t => t !== g.tag_number));
                                    }
                                  }
                                }}
                                className="rounded text-[#0F6E56] focus:ring-emerald-500"
                              />
                              <div className="truncate">
                                <span className="font-mono font-bold text-stone-900 dark:text-stone-100">
                                  {g.tag_number}
                                </span>
                                {g.name && (
                                  <span className="text-stone-700 dark:text-stone-300 font-medium ml-1">
                                    • {g.name}
                                  </span>
                                )}
                                <span className="text-stone-500 dark:text-stone-400 ml-1.5">
                                  ({g.breed || 'Goat'} • {g.gender || 'Unknown'}{g.group ? ` • Group ${g.group.replace(/^GROUP\s*/i, '')}` : ''})
                                </span>
                              </div>
                            </div>

                            <div className="shrink-0 text-right">
                              {isChecked ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Enrolled</span>
                                </span>
                              ) : (
                                <span className="text-[11px] text-stone-400 font-medium">Excluded</span>
                              )}
                            </div>
                          </label>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Scheduled Date */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Scheduled Planned Date <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        value={formScheduledDate}
                        onChange={e => setFormScheduledDate(e.target.value)}
                        className="w-full pl-8 pr-3 py-2.5 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                        required
                      />
                      <Calendar className="w-4 h-4 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Status to Assign Choice */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Status to Assign <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-4 py-2 px-3 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl">
                      <label className="flex items-center gap-1.5 cursor-pointer text-xs">
                        <input
                          type="radio"
                          name="eventStatus"
                          value="Scheduled"
                          checked={formInitialStatus === 'Scheduled'}
                          onChange={() => setFormInitialStatus('Scheduled')}
                          className="text-[#0F6E56] focus:ring-emerald-500"
                        />
                        <span className="font-bold text-teal-700 dark:text-teal-400">Scheduled</span>
                      </label>

                      <label className="flex items-center gap-1.5 cursor-pointer text-xs">
                        <input
                          type="radio"
                          name="eventStatus"
                          value="Completed"
                          checked={formInitialStatus === 'Completed'}
                          onChange={() => setFormInitialStatus('Completed')}
                          className="text-[#0F6E56] focus:ring-emerald-500"
                        />
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">Completed</span>
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 2: HERD SUMMARY (Automatically Computed) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider">
                    Herd Summary &amp; Eligibility
                  </h4>
                  <span className="text-[11px] text-stone-400">Computed from active herd registry</span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {/* Total Herd */}
                  <div className="bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700/80 rounded-2xl p-3 sm:p-4 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/40 text-[#0F6E56] dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400 block leading-tight">Total Herd</span>
                      <span className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 font-mono">{totalHerdCount}</span>
                    </div>
                  </div>

                  {/* Eligible for this vaccine */}
                  <div className="bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700/80 rounded-2xl p-3 sm:p-4 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-950/70 border border-teal-200 dark:border-teal-800/40 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400 block leading-tight">Eligible Scope</span>
                      <span className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 font-mono">{eligibleCount}</span>
                    </div>
                  </div>

                  {/* Flagged for review */}
                  <div className="bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700/80 rounded-2xl p-3 sm:p-4 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-800/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400 block leading-tight">Quarantined</span>
                      <span className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 font-mono">{flaggedCount}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 3: OPTIONAL PLANNING NOTES */}
              <div className="space-y-3">
                {/* Optional Planning Notes */}
                <div>
                  <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                    Planning Notes / Instructions <span className="text-stone-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Enter any reminders, fasting instructions before vaccination, or booster schedules..."
                    value={formNotes}
                    onChange={e => setFormNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                  />
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsScheduleModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSelectedGoats.length === 0}
                  className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs text-white shadow-xs transition-colors cursor-pointer ${
                    formSelectedGoats.length === 0
                      ? 'bg-stone-300 dark:bg-stone-700 cursor-not-allowed opacity-60'
                      : 'bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700'
                  }`}
                >
                  <Calendar className="w-4 h-4" />
                  <span>Save Vaccination Schedule ({formSelectedGoats.length} Goats)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. RECORD ACTUAL VACCINATION ADMINISTRATION MODAL                         */}
      {/* Retrieves product & batch from inventory, confirms dose/route, deducts stock */}
      {/* ========================================================================= */}
      {isRecordAdminModalOpen && eventToAdminister && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-950/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/90 dark:border-emerald-800/60 rounded-3xl p-6 sm:p-7 shadow-2xl text-stone-900 dark:text-stone-100 max-h-[92vh] overflow-y-auto my-auto space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-[#0F6E56] dark:bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                  <Syringe className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                    Record Actual Vaccination
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    Administering <strong className="text-stone-800 dark:text-stone-200">{eventToAdminister.vaccine_name}</strong> to{' '}
                    <strong className="text-stone-800 dark:text-stone-200">{getScopeBadge(eventToAdminister)}</strong> ({getEventAnimalInfo(eventToAdminister).count} animals)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRecordAdminModalOpen(false)}
                className="p-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveActualAdministration} className="space-y-5 text-xs sm:text-sm">
              {/* STEP 1: MEDICAL INVENTORY PRODUCT & BATCH RETRIEVAL */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
                    <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                      1. Vaccine Source &amp; Traceability
                    </h4>
                  </div>
                  <div className="flex items-center gap-1.5 bg-stone-100 dark:bg-stone-800 p-0.5 rounded-lg border border-stone-200 dark:border-stone-700">
                    <button
                      type="button"
                      onClick={() => setAdminUseStoreMed(true)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                        adminUseStoreMed
                          ? 'bg-white dark:bg-stone-750 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                          : 'text-stone-500'
                      }`}
                    >
                      Medical Store
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminUseStoreMed(false);
                        setAdminInventoryId('');
                        setAdminDeductStock(false);
                      }}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all cursor-pointer ${
                        !adminUseStoreMed
                          ? 'bg-white dark:bg-stone-750 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                          : 'text-stone-500'
                      }`}
                    >
                      Manual / External
                    </button>
                  </div>
                </div>

                {adminUseStoreMed ? (
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Select Vaccine from Medical Inventory (Store)
                    </label>
                    <select
                      value={adminInventoryId}
                      onChange={e => handleInventorySelectChange(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer font-medium"
                    >
                      <option value="">-- Select from Store Inventory --</option>
                      {inventoryVaccines.length > 0 && (
                        <optgroup label="Vaccines in Stock">
                          {inventoryVaccines.map(med => (
                            <option key={med.id} value={med.id}>
                              {med.name} — {med.quantity} {med.unit} available {med.batch_number ? `(Batch: ${med.batch_number})` : ''} {med.expiry_date ? `(Exp: ${med.expiry_date})` : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {medications.filter(m => !inventoryVaccines.some(iv => iv.id === m.id)).length > 0 && (
                        <optgroup label="Other Medical Supplies">
                          {medications
                            .filter(m => !inventoryVaccines.some(iv => iv.id === m.id))
                            .map(med => (
                              <option key={med.id} value={med.id}>
                                {med.name} ({med.category}) — {med.quantity} {med.unit}
                              </option>
                            ))}
                        </optgroup>
                      )}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Vaccine Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. CD&T Clostridial Toxoid, Goat Pox Vaccine"
                      value={adminManualVaccineName}
                      onChange={e => setAdminManualVaccineName(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}

                {/* Selected Inventory Product Badge */}
                {adminUseStoreMed && selectedAdminMed && (
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div>
                        <span className="font-bold text-emerald-900 dark:text-emerald-200">
                          {selectedAdminMed.name}
                        </span>
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                          Supplier: {selectedAdminMed.supplier || 'Standard'} • Batch: {selectedAdminMed.batch_number || 'N/A'} • Exp: {selectedAdminMed.expiry_date}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-stone-500 uppercase block">Available Stock</span>
                      <span className="text-sm font-bold text-stone-900 dark:text-stone-100 font-mono">
                        {selectedAdminMed.quantity} {selectedAdminMed.unit}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* STEP 2: DOSE & ROUTE CONFIRMATION */}
              <div className="space-y-3 pt-2 border-t border-stone-100 dark:border-stone-800">
                <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                  2. Dosage &amp; Administration Route
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Dose (per animal) <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={adminDose}
                      onChange={e => setAdminDose(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="2 ml SQ">2 ml SQ</option>
                      <option value="1 ml SQ">1 ml SQ</option>
                      <option value="2 ml IM">2 ml IM</option>
                      <option value="1 ml IM">1 ml IM</option>
                      <option value="0.5 ml SQ">0.5 ml SQ</option>
                      <option value="5 ml Oral">5 ml Oral</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Route of Administration <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={adminRoute}
                      onChange={e => setAdminRoute(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="Subcutaneous (SQ)">Subcutaneous (SQ)</option>
                      <option value="Intramuscular (IM)">Intramuscular (IM)</option>
                      <option value="Intranasal">Intranasal</option>
                      <option value="Oral">Oral</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* STEP 3: ADMINISTRATOR & ACTUAL DATE */}
              <div className="space-y-3 pt-2 border-t border-stone-100 dark:border-stone-800">
                <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                  3. Administration Record
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Administrator / Attending Veterinarian
                    </label>
                    <div className="px-3 py-2 bg-stone-100 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs font-semibold text-stone-900 dark:text-stone-100 flex items-center justify-between">
                      <span>{adminAdministrator || activeStaffUser?.full_name || 'Veterinary Officer'}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                        Verified Account
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Actual Administration Date <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        value={adminDate}
                        onChange={e => setAdminDate(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                        required
                      />
                      <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                    Clinical Observations / Notes
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Enter any notes on vaccination storage, adverse reactions or herd behavior..."
                    value={adminNotes}
                    onChange={e => setAdminNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                  />
                </div>
              </div>

              {/* STEP 4: INVENTORY STOCK DEDUCTION */}
              {selectedAdminMed && (
                <div className="p-4 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-stone-800 dark:text-stone-200">
                      <input
                        type="checkbox"
                        checked={adminDeductStock}
                        onChange={e => setAdminDeductStock(e.target.checked)}
                        className="rounded-md text-[#0F6E56] focus:ring-emerald-500"
                      />
                      <span>Deduct quantity used from Medical Inventory</span>
                    </label>
                    <span className="text-[11px] text-stone-500 dark:text-stone-400">
                      Auto-synchronizes stock levels
                    </span>
                  </div>

                  {adminDeductStock && (
                    <div className="flex items-center justify-between gap-4 pt-1">
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-stone-600 dark:text-stone-400 font-medium">
                          Quantity to deduct:
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={selectedAdminMed.quantity * 2}
                          value={adminDeductAmount}
                          onChange={e => setAdminDeductAmount(Math.max(1, Number(e.target.value) || 1))}
                          className="w-20 px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-lg text-xs font-mono font-bold text-stone-900 dark:text-stone-100 text-center"
                        />
                        <span className="text-xs text-stone-500">{selectedAdminMed.unit}</span>
                      </div>

                      <div className="text-right text-xs">
                        <span className="text-stone-400 text-[11px] block">Stock after deduction:</span>
                        <span className={`font-mono font-bold ${
                          selectedAdminMed.quantity - adminDeductAmount < 0
                            ? 'text-rose-600'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}>
                          {Math.max(0, selectedAdminMed.quantity - adminDeductAmount)} {selectedAdminMed.unit}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex items-center justify-between pt-4 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsRecordAdminModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm Administration &amp; Complete Event</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. EVENT DETAILS VIEW MODAL (Triggered by "View >" on any row)            */}
      {/* ========================================================================= */}
      {selectedEventForView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-950/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/90 dark:border-emerald-800/60 rounded-3xl p-6 sm:p-7 shadow-2xl text-stone-900 dark:text-stone-100 max-h-[92vh] overflow-y-auto my-auto space-y-6">
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-[#0F6E56] dark:bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                  <Syringe className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                      {selectedEventForView.vaccine_name}
                    </h3>
                    {selectedEventForView.status === 'Completed' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                        Completed
                      </span>
                    )}
                    {selectedEventForView.status === 'Scheduled' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800/70">
                        Scheduled
                      </span>
                    )}
                    {selectedEventForView.status === 'Overdue' && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                        Overdue
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    Target: {getScopeBadge(selectedEventForView)} • {getEventAnimalInfo(selectedEventForView).count} Animals
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEventForView(null)}
                className="p-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Event Specs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-stone-50 dark:bg-stone-850 p-4 rounded-2xl border border-stone-200 dark:border-stone-700 text-xs">
              <div>
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Scheduled Date</span>
                <span className="text-stone-900 dark:text-stone-100 font-mono font-medium">{selectedEventForView.date}</span>
              </div>
              <div>
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Admin Date</span>
                <span className="text-stone-900 dark:text-stone-100 font-mono font-medium">
                  {selectedEventForView.administration_date || 'Pending'}
                </span>
              </div>
              <div>
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Dosage &amp; Route</span>
                <span className="text-stone-900 dark:text-stone-100 font-medium">
                  {selectedEventForView.dose || 'Pending'} ({selectedEventForView.route || 'SQ'})
                </span>
              </div>
              <div>
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Batch Number</span>
                <span className="text-stone-900 dark:text-stone-100 font-mono font-medium">
                  {selectedEventForView.batch_number || 'Pending'}
                </span>
              </div>
              <div>
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Manufacturer</span>
                <span className="text-stone-900 dark:text-stone-100 font-medium">
                  {selectedEventForView.manufacturer || 'Standard'}
                </span>
              </div>
              <div>
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Expiry Date</span>
                <span className="text-stone-900 dark:text-stone-100 font-mono font-medium">
                  {selectedEventForView.expiry_date || 'N/A'}
                </span>
              </div>
              <div className="col-span-2">
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Administrator</span>
                <span className="text-stone-900 dark:text-stone-100 font-medium truncate">
                  {selectedEventForView.administrator || (selectedEventForView.status === 'Completed' ? 'Farm Vet' : 'Pending')}
                </span>
              </div>
            </div>

            {selectedEventForView.notes && (
              <div className="p-3 bg-stone-50 dark:bg-stone-850 rounded-xl border border-stone-200 dark:border-stone-700 text-xs text-stone-700 dark:text-stone-300">
                <span className="font-semibold text-stone-600 dark:text-stone-400 block mb-0.5">Notes:</span>
                <p>{selectedEventForView.notes}</p>
              </div>
            )}

            {/* Individual Animals Enrollment List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-700 dark:text-stone-300">
                <span>Enrolled Animals ({getEventAnimalInfo(selectedEventForView).count}):</span>
                <span className="text-stone-500 font-normal">Tap status to update</span>
              </div>

              <div className="max-h-56 overflow-y-auto space-y-1.5 p-2 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-700">
                {getEventAnimalInfo(selectedEventForView).enrolledGoats.length === 0 ? (
                  <div className="py-4 text-center text-xs text-stone-400">
                    No animals enrolled for this protocol.
                  </div>
                ) : (
                  getEventAnimalInfo(selectedEventForView).enrolledGoats.map(g => {
                    const st =
                      selectedEventForView.individual_statuses?.[g.tag_number] ||
                      (selectedEventForView.status === 'Completed' ? 'Administered' : 'Pending');
                    return (
                      <div
                        key={g.id || g.tag_number}
                        className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-stone-900 dark:text-stone-100">{g.tag_number}</span>
                          <span className="text-stone-500 dark:text-stone-400">
                            ({g.breed || 'Goat'} • {g.gender || 'Unknown'}{g.group ? ` • Group ${g.group.replace(/^GROUP\s*/i, '')}` : ''})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleIndividualStatus(g.tag_number)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                            st === 'Administered'
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700'
                              : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white border border-stone-300 dark:border-stone-700'
                          }`}
                        >
                          {st === 'Administered' ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              <span>Administered</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3 text-stone-400" />
                              <span>Pending</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={() => handleDeleteEvent(selectedEventForView.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Event</span>
              </button>

              <div className="flex items-center gap-2">
                {selectedEventForView.status !== 'Completed' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        handleOpenRecordAdminModal(selectedEventForView);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                    >
                      <Syringe className="w-4 h-4" />
                      <span>Record Administration &amp; Stock</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkEventCompleted(selectedEventForView.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>Quick Complete</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedEventForView(null)}
                  className="px-4 py-2 rounded-xl border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp-Style Floating Action Button for Vet Frontline */}
      {activeRole === 'Vet' && (
        <button
          type="button"
          id="btn-schedule-vaccination-fab"
          onClick={() => handleOpenScheduleModal('default')}
          aria-label="Schedule Vaccination"
          title="Schedule Vaccination"
          className="fixed bottom-20 right-4 sm:bottom-8 sm:right-8 z-40 w-14 h-14 rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] active:scale-95 text-white flex items-center justify-center shadow-xl shadow-emerald-950/30 hover:shadow-2xl transition-all duration-150 cursor-pointer"
        >
          <Plus className="w-8 h-8 text-white stroke-[2.75]" />
        </button>
      )}
    </div>
  );
};
