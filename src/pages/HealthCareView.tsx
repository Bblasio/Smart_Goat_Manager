import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import {
  Plus,
  Search,
  Filter,
  Trash2,
  Calendar,
  HeartPulse,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Activity,
  AlertCircle,
  TrendingDown,
  TrendingUp,
  Sparkles,
  Stethoscope,
  Clock,
  Eye,
  CheckCircle2,
  X,
  Bell,
  Syringe,
  Edit2,
  RotateCcw,
  ShieldAlert,
  ArrowLeft,
  Store,
  ExternalLink,
  Package,
} from 'lucide-react';
import { HealthRecord, GoatRecord, AppView, MortalityRecord } from '../types';
import { Pagination } from '../components/Pagination';
import { QuarantineMonitorWidget } from '../components/QuarantineMonitorWidget';
import { QuarantineActionModal } from '../components/QuarantineActionModal';
import { VaccinationScheduleModule } from '../components/vaccination/VaccinationScheduleModule';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { downloadMortalityExcel, downloadBrandedExcel } from '../utils/excelExport';
import { exportBrandedSectionPDF, exportMortalityPDF } from '../utils/pdfExport';
import { OwnerExportMenu } from '../components/OwnerExportMenu';
import { PeriodFilterControls } from '../components/DatePeriodFilterBar';
import { DateFilterState, createDefaultDateFilter, matchesDateFilter } from '../utils/dateFilter';
import {
  getSoldOrDeadIdentifiers,
  isIdentifierSoldOrDead,
  isGoatStatusExited,
} from '../utils/healthMetricsHelper';

interface HealthCareViewProps {
  onNavigate: (view: AppView) => void;
  onOpenAddModal: () => void;
  initialTab?: 'health_records' | 'checkups' | 'vaccinations' | 'treatments' | 'quarantine' | 'mortality';
  initialGoatTag?: string;
  onBack?: () => void;
}

type HealthSubTab = 'health_records' | 'vaccinations' | 'quarantine' | 'mortality';

export const HealthCareView: React.FC<HealthCareViewProps> = ({
  onNavigate,
  onOpenAddModal,
  initialTab = 'health_records',
  initialGoatTag,
  onBack,
}) => {
  const {
    farmName,
    user,
    health,
    goats,
    deleteHealth,
    updateGoat,
    deleteGoat,
    addHealth,
    updateHealth,
    addGoat,
    mortalities,
    addMortality,
    updateMortality,
    deleteMortality,
    restoreMortalityGoat,
    activeRole,
    activeStaffUser,
    medications,
    updateMedication,
    farmTasks,
    toggleTaskDone,
    logActivity,
    kidGrowthRecords,
    updateKidGrowthRecord,
    sales,
  } = useFarm();
  const isOwner = activeRole === 'Owner';
  const isVet = activeRole === 'Vet' || activeStaffUser?.role === 'Vet';
  const canEditMortality = isOwner || isVet;
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { confirmDelete } = useConfirmDialog();

  const soldOrDeadIds = useMemo(
    () => getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords),
    [goats, sales, mortalities, kidGrowthRecords]
  );

  const [viewingMortalityItem, setViewingMortalityItem] = useState<any | null>(null);

  const normalizeTab = (tab?: string): HealthSubTab => {
    if (tab === 'vaccinations' || tab === 'quarantine' || tab === 'mortality') {
      return tab;
    }
    return 'health_records';
  };

  const [activeSubTab, setActiveSubTab] = useState<HealthSubTab>(() => normalizeTab(initialTab));
  const [isQuarantineActionModalOpen, setIsQuarantineActionModalOpen] = useState(false);
  const [expandedMortalityIds, setExpandedMortalityIds] = useState<Record<string, boolean>>({});
  const [expandedHealthIds, setExpandedHealthIds] = useState<Record<string, boolean>>({});
  const [healthDateFilter, setHealthDateFilter] = useState<DateFilterState>(() => createDefaultDateFilter('all'));
  const [mortalityDateFilter, setMortalityDateFilter] = useState<DateFilterState>(() => createDefaultDateFilter('all'));

  const toggleMortalityExpand = (id: string) => {
    setExpandedMortalityIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleHealthExpand = (id: string) => {
    setExpandedHealthIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Staff reported deaths pending vet verification
  const staffReportedDeaths = useMemo(() => {
    return goats.filter(
      g =>
        !isGoatStatusExited(g.status, g.death_date) &&
        !isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) &&
        !isIdentifierSoldOrDead(g.id, soldOrDeadIds) &&
        (g.status === 'Awaiting Vet' || Boolean(g.awaiting_vet_confirmation))
    );
  }, [goats, soldOrDeadIds]);

  // Sync activeSubTab if initialTab changes from parent
  useEffect(() => {
    if (initialTab) {
      setActiveSubTab(normalizeTab(initialTab));
    }
  }, [initialTab]);

  // Helper to compute age at death automatically based on registered DOB and mortality date
  const computeAgeAtDeath = (dob?: string, deathDate?: string): string => {
    if (!dob) return '';
    try {
      const birth = new Date(dob);
      const death = new Date(deathDate || new Date());
      if (isNaN(birth.getTime()) || isNaN(death.getTime())) return '';
      const diffDays = Math.max(0, Math.floor((death.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24)));
      if (diffDays < 30) {
        return `${diffDays} days (Kid)`;
      }
      const totalMonths = Math.floor(diffDays / 30.4375);
      if (totalMonths < 12) {
        return `${totalMonths} months`;
      }
      const years = Math.floor(totalMonths / 12);
      const remainingMonths = totalMonths % 12;
      return remainingMonths > 0 ? `${years} yr, ${remainingMonths} mos` : `${years} yrs`;
    } catch {
      return '';
    }
  };

  // If navigated with initialGoatTag (e.g. from Vet Frontline Tasks), automatically open mortality feedback modal
  useEffect(() => {
    if (initialTab === 'mortality' && initialGoatTag) {
      const cleanTarget = initialGoatTag.trim().toUpperCase().replace(/^#+/, '');
      const matchInAwaiting = goats.find(
        g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTarget
      );
      if (matchInAwaiting) {
        const todayDate = new Date().toISOString().split('T')[0];
        const autoAge = computeAgeAtDeath(matchInAwaiting.dob, todayDate);
        setEditingMortalityItem({
          id: '',
          goat_id: matchInAwaiting.tag_number,
          name: matchInAwaiting.name,
          breed: matchInAwaiting.breed,
          gender: matchInAwaiting.gender,
          goatRecordId: matchInAwaiting.id,
          death_date: todayDate,
          death_cause: 'Acute Pneumonia (PPR / Pasteurellosis)',
          death_notes: matchInAwaiting.death_sighting_notes || '',
          death_examiner: activeStaffUser?.full_name || (activeRole === 'Vet' ? 'Dr. Wekesa (Veterinary Officer)' : 'Veterinary Officer'),
          death_age: autoAge,
          death_weight_kg: matchInAwaiting.weight_kg,
        });
        setMortalityGoatTag(matchInAwaiting.tag_number);
        setMortalityDate(todayDate);
        setMortalityNotes(matchInAwaiting.death_sighting_notes || '');
        if (autoAge) setMortalityAge(autoAge);
        if (matchInAwaiting.weight_kg) setMortalityWeight(String(matchInAwaiting.weight_kg));
        setIsMortalityModalOpen(true);
      }
    }
  }, [initialTab, initialGoatTag, goats, activeStaffUser, activeRole]);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [expandedMobileIds, setExpandedMobileIds] = useState<Record<string, boolean>>({});

  // Mortality Modal & Form State
  const [isMortalityModalOpen, setIsMortalityModalOpen] = useState(false);
  const [editingMortalityItem, setEditingMortalityItem] = useState<{
    id: string;
    goat_id: string;
    name?: string;
    breed?: string;
    gender?: string;
    goatRecordId?: string;
    healthRecordId?: string;
    death_date: string;
    death_cause: string;
    death_notes?: string;
    death_examiner?: string;
    death_age?: string;
    death_weight_kg?: number;
  } | null>(null);

  const [mortalityGoatTag, setMortalityGoatTag] = useState('');
  const [mortalityDate, setMortalityDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [mortalityCause, setMortalityCause] = useState('Pneumonia');
  const [mortalityCustomCause, setMortalityCustomCause] = useState('');
  const [mortalityExaminer, setMortalityExaminer] = useState('');
  const [mortalityAge, setMortalityAge] = useState('');
  const [mortalityWeight, setMortalityWeight] = useState<string | number>('');
  const [mortalityNotes, setMortalityNotes] = useState('');
  const [isSubmittingMortality, setIsSubmittingMortality] = useState(false);

  // Vet Health Check & Treatment Modal State (Logged by Vet)
  const [isHealthLogModalOpen, setIsHealthLogModalOpen] = useState(false);
  const [healthTargetScope, setHealthTargetScope] = useState<'all_herd' | 'kids' | 'group' | 'specific_goat' | 'staff_reported'>('all_herd');
  const [healthTargetGroup, setHealthTargetGroup] = useState<string>('Kids');
  const [healthKidTag, setHealthKidTag] = useState<string>('all');
  const [healthGoatTag, setHealthGoatTag] = useState('');
  const [healthStaffReportedTag, setHealthStaffReportedTag] = useState('');
  const [healthTreatmentType, setHealthTreatmentType] = useState('');
  const [healthCondition, setHealthCondition] = useState('');
  const [healthCheckupDate, setHealthCheckupDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [healthStatus, setHealthStatus] = useState<'Healthy' | 'Under Treatment' | 'Observation' | 'Critical' | 'Culling'>('Healthy');
  const [healthVetName, setHealthVetName] = useState('');
  const [healthNotes, setHealthNotes] = useState('');
  const [isSubmittingHealth, setIsSubmittingHealth] = useState(false);

  // Medication source: 'store' (Farm pharmacy) or 'not_store' (Manual external entry)
  const [healthMedSource, setHealthMedSource] = useState<'store' | 'not_store'>('store');
  const [healthMedId, setHealthMedId] = useState<string>('');
  const [healthManualMedName, setHealthManualMedName] = useState<string>('');
  const [healthMedDosePerAnimal, setHealthMedDosePerAnimal] = useState<string>('2 ml');
  const [healthRoute, setHealthRoute] = useState<string>('Intramuscular (IM)');

  // Store Drawer / Quick Pharmacy Store Inspector
  const [isStoreDrawerOpen, setIsStoreDrawerOpen] = useState(false);
  const [storeSearchQuery, setStoreSearchQuery] = useState('');

  // Active goats in herd (not sold, deceased, or awaiting vet death verification)
  const activeGoatsList = useMemo(() => {
    return goats.filter(
      g =>
        !isGoatStatusExited(g.status, g.death_date) &&
        g.status !== 'Awaiting Vet' &&
        !g.awaiting_vet_confirmation &&
        !isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) &&
        !isIdentifierSoldOrDead(g.id, soldOrDeadIds)
    );
  }, [goats, soldOrDeadIds]);

  // Accurate kids list fetched directly from the Kids Registry (`kidGrowthRecords`)
  const kidGoatsList = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{
      id: string;
      kid_tag: string;
      tag_number: string;
      name?: string;
      breed: string;
      gender: string;
      dob?: string;
      weight_kg?: number;
      status: string;
      dam_tag?: string;
      sire_tag?: string;
      matchingGoat?: GoatRecord;
    }> = [];

    // 1. Primary Source: kids registered in the kids registry (kidGrowthRecords)
    // Filter out kids marked as 'Sold' or 'Dead'
    (kidGrowthRecords || []).forEach(k => {
      const clean = (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase();
      if (!clean || seen.has(clean)) return;
      if (isGoatStatusExited(k.status) || isIdentifierSoldOrDead(k.kid_tag, soldOrDeadIds) || isIdentifierSoldOrDead(k.id, soldOrDeadIds)) return;

      seen.add(clean);
      const matchingGoat = activeGoatsList.find(
        g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === clean
      );

      const latestWeight =
        k.weaning_weight_kg !== undefined && k.weaning_weight_kg !== null
          ? k.weaning_weight_kg
          : k.thirty_day_weight_kg !== undefined && k.thirty_day_weight_kg !== null
          ? k.thirty_day_weight_kg
          : matchingGoat?.weight_kg !== undefined && matchingGoat?.weight_kg !== null
          ? matchingGoat.weight_kg
          : k.birth_weight_kg;

      list.push({
        id: k.id,
        kid_tag: clean,
        tag_number: clean,
        name: k.kid_name || matchingGoat?.name,
        breed: k.breed || matchingGoat?.breed || 'Boer',
        gender: k.gender || matchingGoat?.gender || 'Unknown',
        dob: k.dob || matchingGoat?.dob,
        weight_kg: latestWeight,
        status: k.status || 'Nursing',
        dam_tag: k.dam_tag || matchingGoat?.dam_tag,
        sire_tag: k.sire_tag || matchingGoat?.sire_tag,
        matchingGoat,
      });
    });

    // 2. Also include any kid in active herd records not yet indexed in kidGrowthRecords
    activeGoatsList.forEach(g => {
      const clean = (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase();
      if (!clean || seen.has(clean)) return;
      const isKidCategory = (g as any).category?.toLowerCase() === 'kid';
      const isKidGroup = (g.group || '').toLowerCase() === 'kids';
      const isKidGender = (g.gender || '').toLowerCase().includes('kid');
      const isKidTag = clean.startsWith('K-') || clean.startsWith('KD-') || clean.startsWith('G-');
      
      let isYoungKid = false;
      if (g.dob) {
        try {
          const ageDays = (Date.now() - new Date(g.dob).getTime()) / (1000 * 60 * 60 * 24);
          if (ageDays <= 210) isYoungKid = true;
        } catch {}
      }

      if (isKidCategory || isKidGroup || isKidGender || (isKidTag && isYoungKid)) {
        seen.add(clean);
        list.push({
          id: g.id,
          kid_tag: clean,
          tag_number: clean,
          name: g.name,
          breed: g.breed,
          gender: g.gender,
          dob: g.dob,
          weight_kg: g.weight_kg,
          status: 'Nursing',
          dam_tag: g.dam_tag,
          sire_tag: g.sire_tag,
          matchingGoat: g,
        });
      }
    });

    return list;
  }, [kidGrowthRecords, activeGoatsList, soldOrDeadIds]);

  // Distinct groups across the farm
  const availableGroups = useMemo(() => {
    const set = new Set<string>();
    set.add('Kids');
    set.add('Milking Does');
    set.add('Dry Does');
    set.add('Bucks');
    set.add('Weaners');
    activeGoatsList.forEach(g => {
      if (g.group && typeof g.group === 'string' && g.group.trim()) {
        set.add(g.group.trim());
      }
    });
    return Array.from(set);
  }, [activeGoatsList]);

  // Goats reported by staff or with clinical flags
  const staffReportedGoatsList = useMemo(() => {
    const list: GoatRecord[] = [];
    const seenIds = new Set<string>();

    goats.forEach(g => {
      if (
        isGoatStatusExited(g.status, g.death_date) ||
        isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) ||
        isIdentifierSoldOrDead(g.id, soldOrDeadIds)
      ) {
        return;
      }
      const st = (g.status || '').toLowerCase().trim();
      const isFlagged =
        Boolean(g.awaiting_vet_confirmation) ||
        st === 'sick' ||
        st === 'observation' ||
        st === 'under observation' ||
        st === 'under treatment' ||
        st === 'critical' ||
        st === 'awaiting vet' ||
        Boolean(g.death_sighting_notes);

      if (isFlagged && !seenIds.has(g.id)) {
        seenIds.add(g.id);
        list.push(g);
      }
    });

    // Also include any goat that has an active health record reported by staff
    (health || []).forEach(h => {
      const st = (h.status || '').toLowerCase().trim();
      if (st === 'recovered' || st === 'healthy' || st === 'deceased' || st === 'culled') return;
      if (isIdentifierSoldOrDead(h.goat_id, soldOrDeadIds)) return;
      if (Boolean(h.reported_by) || st === 'observation' || st === 'under treatment' || h.checkup_type === 'Illness') {
        const cleanGid = (h.goat_id || '').replace(/^#+/, '').trim().toUpperCase();
        const matchedGoat = goats.find(
          g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanGid || g.id === h.goat_id
        );
        if (
          matchedGoat &&
          !seenIds.has(matchedGoat.id) &&
          !isGoatStatusExited(matchedGoat.status, matchedGoat.death_date) &&
          !isIdentifierSoldOrDead(matchedGoat.tag_number, soldOrDeadIds) &&
          !isIdentifierSoldOrDead(matchedGoat.id, soldOrDeadIds)
        ) {
          seenIds.add(matchedGoat.id);
          list.push(matchedGoat);
        }
      }
    });

    return list;
  }, [goats, health, soldOrDeadIds]);

  // Target identification details helper
  const getTargetDetails = () => {
    if (healthTargetScope === 'all_herd') {
      return {
        label: `All Herd (${activeGoatsList.length} head)`,
        animalCount: activeGoatsList.length,
        isGroupOrHerd: true,
      };
    }
    if (healthTargetScope === 'kids') {
      if (healthKidTag === 'all' || !healthKidTag) {
        return {
          label: `All Kids (${kidGoatsList.length} head)`,
          animalCount: kidGoatsList.length,
          isGroupOrHerd: true,
        };
      } else {
        const cleanSelected = healthKidTag.replace(/^#+/, '').trim().toUpperCase();
        const match = kidGoatsList.find(
          k => k.kid_tag.toUpperCase() === cleanSelected || k.tag_number.toUpperCase() === cleanSelected || k.id === healthKidTag
        );
        const tag = match ? match.kid_tag : (cleanSelected || 'Kid');
        return {
          label: tag,
          animalCount: 1,
          isGroupOrHerd: false,
          goat: match?.matchingGoat,
        };
      }
    }
    if (healthTargetScope === 'group') {
      const count = activeGoatsList.filter(g => (g.group || '').toLowerCase() === healthTargetGroup.toLowerCase()).length;
      return {
        label: `Group: ${healthTargetGroup} (${count} head)`,
        animalCount: count,
        isGroupOrHerd: true,
      };
    }
    if (healthTargetScope === 'staff_reported') {
      const match = staffReportedGoatsList.find(
        g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === healthStaffReportedTag.replace(/^#+/, '').trim().toUpperCase() || g.id === healthStaffReportedTag
      );
      const tag = match ? match.tag_number.replace(/^#+/, '') : (healthStaffReportedTag.replace(/^#+/, '') || 'Staff Reported');
      return {
        label: tag,
        animalCount: 1,
        isGroupOrHerd: false,
        goat: match,
      };
    }
    // specific_goat
    const match = activeGoatsList.find(
      g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === healthGoatTag.replace(/^#+/, '').trim().toUpperCase() || g.id === healthGoatTag
    );
    const tag = match ? match.tag_number.replace(/^#+/, '') : (healthGoatTag.replace(/^#+/, '') || 'Goat');
    return {
      label: tag,
      animalCount: 1,
      isGroupOrHerd: false,
      goat: match,
    };
  };

  const selectedHealthMedication = useMemo(() => {
    return (medications || []).find(m => m.id === healthMedId);
  }, [medications, healthMedId]);

  // Vet Examination Modal State & Pharmacy Store Connection
  const [isExamineModalOpen, setIsExamineModalOpen] = useState(false);
  const [examiningRecord, setExaminingRecord] = useState<HealthRecord | null>(null);
  const [examCondition, setExamCondition] = useState('Physical injury');
  const [examTreatment, setExamTreatment] = useState('');
  const [examStatus, setExamStatus] = useState<'Healthy' | 'Recovered' | 'Under Treatment' | 'Under Observation' | 'Quarantine' | 'Critical'>('Under Treatment');
  const [examNotes, setExamNotes] = useState('');
  const [examVetName, setExamVetName] = useState('Vet Wekesa');
  const [examReportedBy, setExamReportedBy] = useState('Blasio Ochieng');
  const [isSubmittingExam, setIsSubmittingExam] = useState(false);

  // Pharmacy / Store Inventory Integration for Examine Modal
  const [medicationSource, setMedicationSource] = useState<'store' | 'external' | 'none'>('store');
  const [selectedMedId, setSelectedMedId] = useState<string>('');
  const [medDoseQty, setMedDoseQty] = useState<number | string>(3.4);
  const [medDoseDisplay, setMedDoseDisplay] = useState<string>('3.4 ml');

  const selectedMedication = useMemo(() => {
    return (medications || []).find(m => m.id === selectedMedId);
  }, [medications, selectedMedId]);

  const isVetExamined = (vetName?: string) => {
    if (!vetName) return false;
    const lower = vetName.trim().toLowerCase();
    return lower !== '' && lower !== 'lula' && lower !== 'farm staff' && lower !== 'staff' && lower !== 'staff attendant' && lower !== 'unassigned';
  };

  // Memoized values for the Vet Clinical Examination Form Modal
  const examiningGoat = useMemo(() => {
    if (!examiningRecord) return null;
    const clean = (examiningRecord.goat_id || '').replace(/^#+/, '').trim().toUpperCase();
    return goats.find(g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === clean || g.id === clean) || null;
  }, [examiningRecord, goats]);

  const cleanExamGoatTag = examiningRecord ? (examiningRecord.goat_id || '').replace(/^#+/, '').trim().toUpperCase() : 'G07';

  const goatGroupStr = useMemo(() => {
    if (examiningGoat?.group) {
      return examiningGoat.group.toLowerCase().includes('group') ? examiningGoat.group : `Group ${examiningGoat.group}`;
    }
    return 'Group B';
  }, [examiningGoat]);

  const goatGenderStr = useMemo(() => {
    if (examiningGoat?.gender) {
      return examiningGoat.gender === 'Female' ? 'Doe' : examiningGoat.gender === 'Male' ? 'Buck' : examiningGoat.gender;
    }
    return 'Doe';
  }, [examiningGoat]);

  const goatWeightStr = useMemo(() => {
    if (examiningGoat?.weight_kg) return `${examiningGoat.weight_kg} kg`;
    return '34 kg';
  }, [examiningGoat]);

  const reportedSymptoms = useMemo(() => {
    if (!examiningRecord) return ['Off feed', 'Limping'];
    const notes = examiningRecord.notes || '';
    const match = notes.match(/Symptoms:\s*([^,\n]+(?:,\s*[^,\n]+)*)/i);
    if (match && match[1]) {
      const items = match[1].split(',').map(s => s.trim()).filter(Boolean);
      if (items.length > 0) return items;
    }
    if (notes && !notes.startsWith('Symptoms:') && notes.length < 40) {
      return [notes.trim()];
    }
    if (examiningRecord.condition && examiningRecord.condition !== 'Routine' && examiningRecord.condition !== 'Observation') {
      return [examiningRecord.condition];
    }
    return ['Off feed', 'Limping'];
  }, [examiningRecord]);

  const reportedDateStr = useMemo(() => {
    if (!examiningRecord?.checkup_date) return '22 Oct';
    try {
      const d = new Date(examiningRecord.checkup_date);
      if (isNaN(d.getTime())) return examiningRecord.checkup_date;
      return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    } catch {
      return examiningRecord.checkup_date;
    }
  }, [examiningRecord]);

  const handleOpenExamineModal = (record: HealthRecord) => {
    setExaminingRecord(record);
    setExamCondition(record.condition && record.condition !== 'Routine' && record.condition !== 'Observation' ? record.condition : 'Physical injury');
    setExamTreatment(record.treatment || '');
    const currentStatus = record.status as any;
    if (['Healthy', 'Recovered', 'Under Treatment', 'Under Observation', 'Quarantine', 'Critical'].includes(currentStatus)) {
      setExamStatus(currentStatus);
    } else {
      setExamStatus('Under Treatment');
    }
    setExamNotes(record.notes && !record.notes.startsWith('Symptoms:') ? record.notes : '');
    
    // Attending Veterinarian
    const initialVet = 
      (record.vet_name && isVetExamined(record.vet_name) ? record.vet_name : '') || 
      activeStaffUser?.full_name || 
      'Vet Wekesa';
    setExamVetName(initialVet);

    // Reporter Name (Correctable)
    const initialReporter = 
      record.reported_by || 
      (record.vet_name && !isVetExamined(record.vet_name) ? record.vet_name : '') || 
      (record.notes?.match(/reported by[:\s]+([^,\n]+)/i)?.[1]?.trim()) ||
      activeStaffUser?.full_name || 
      'Blasio Ochieng';
    setExamReportedBy(initialReporter);

    // Initialize pharmacy store selection
    const availableMeds = medications || [];
    if (availableMeds.length > 0) {
      setMedicationSource('store');
      setSelectedMedId(availableMeds[0].id);
      setMedDoseDisplay('3.4 ml');
      setMedDoseQty(3.4);
    } else {
      setMedicationSource('external');
      setSelectedMedId('');
      setMedDoseDisplay('');
      setMedDoseQty(1);
    }

    setIsExamineModalOpen(true);
  };

  const handleSaveExamination = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examiningRecord) return;

    const conditionVal = examCondition.trim() || 'Physical injury';
    const cleanVet = examVetName.trim() || activeStaffUser?.full_name || 'Vet Wekesa';
    const cleanReporter = examReportedBy.trim() || 'Blasio Ochieng';
    const cleanTag = (examiningRecord.goat_id || '').replace(/^#+/, '').trim().toUpperCase();

    // Verify store inventory availability if using farm store
    let finalTreatment = '';
    let qtyNumber = 0;

    if (medicationSource === 'store') {
      if (selectedMedication) {
        const doseMatch = (medDoseDisplay || '').toString().match(/([0-9]+(?:\.[0-9]+)?)/);
        qtyNumber = doseMatch ? parseFloat(doseMatch[1]) : 1;

        if (qtyNumber > selectedMedication.quantity) {
          showToast(
            `Insufficient stock: Only ${selectedMedication.quantity} ${selectedMedication.unit} of ${selectedMedication.name} available in store.`,
            'error'
          );
          return;
        }

        const doseText = medDoseDisplay.trim() || `${qtyNumber} ${selectedMedication.unit}`;
        const medSummary = `${selectedMedication.name} (${doseText})`;
        finalTreatment = examTreatment.trim() ? `${medSummary} — ${examTreatment.trim()}` : medSummary;
      } else {
        finalTreatment = examTreatment.trim() || 'Dispensed from Farm Store';
      }
    } else if (medicationSource === 'external') {
      finalTreatment = examTreatment.trim() || 'Veterinary-supplied medication';
    } else {
      finalTreatment = examTreatment.trim() || 'Clinical observation, no medication administered';
    }

    try {
      setIsSubmittingExam(true);
      await runWithLoading(
        async () => {
          // 1. Deduct medication from store inventory if source is store
          if (medicationSource === 'store' && selectedMedication && qtyNumber > 0) {
            const newStock = Math.max(0, Number((selectedMedication.quantity - qtyNumber).toFixed(2)));
            await updateMedication(selectedMedication.id, { quantity: newStock });
            await logActivity(
              `Veterinary Exam: Dispensed ${qtyNumber} ${selectedMedication.unit} of ${selectedMedication.name} from store inventory for goat ${cleanTag}`,
              'Health'
            );
          }

          // 2. Map health and herd clinical status
          const mappedHealthStatus: HealthRecord['status'] =
            examStatus === 'Recovered' ? 'Recovered' :
            examStatus === 'Healthy' ? 'Healthy' :
            examStatus === 'Critical' ? 'Critical' :
            examStatus === 'Under Treatment' ? 'Under Treatment' : 'Observation';

          const mappedGoatStatus: GoatRecord['status'] =
            examStatus === 'Healthy' || examStatus === 'Recovered' ? 'Active' :
            examStatus === 'Quarantine' ? 'Quarantine' :
            examStatus === 'Critical' ? 'Critical' :
            examStatus === 'Under Treatment' ? 'Under Treatment' : 'Observation';

          // 3. Update clinical health record
          await updateHealth(examiningRecord.id, {
            condition: conditionVal,
            treatment: finalTreatment,
            status: mappedHealthStatus,
            notes: examNotes.trim() || examiningRecord.notes || '',
            vet_name: cleanVet,
            reported_by: cleanReporter,
          });

          // 4. Synchronize goat herd status
          const targetGoat = goats.find(
            g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTag || g.id === examiningRecord.goat_id
          );

          if (targetGoat) {
            // Animals on quarantine strictly remain in quarantine!
            const nextStatus = targetGoat.status === 'Quarantine' ? 'Quarantine' : mappedGoatStatus;
            await updateGoat(targetGoat.id, {
              status: nextStatus,
              awaiting_vet_confirmation: false,
            });
          }
        },
        `Saving clinical examination for ${cleanTag}...`,
        'Updating veterinary health record'
      );

      const stockMsg = medicationSource === 'store' && selectedMedication ? ` (${selectedMedication.name} stock updated)` : '';
      showToast(`Examination recorded for ${cleanTag}. Status: ${examStatus}${stockMsg}.`, 'success');
      setIsExamineModalOpen(false);
      setExaminingRecord(null);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save examination record.', 'error');
    } finally {
      setIsSubmittingExam(false);
    }
  };

  const toggleMobileExpand = (id: string) => {
    setExpandedMobileIds(prev => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Open action modal tailored to the active tab (no prepopulated fake data)
  const handleOpenActiveActionModal = () => {
    if (activeSubTab === 'mortality') {
      handleOpenAddMortality();
    } else {
      setHealthTargetScope('all_herd');
      setHealthTargetGroup('Kids');
      setHealthKidTag('all');
      setHealthGoatTag('');
      setHealthStaffReportedTag('');
      setHealthTreatmentType('');
      setHealthCondition('');
      setHealthMedSource('store');
      setHealthManualMedName('');
      setHealthStatus('Healthy');
      setHealthNotes('');
      const defaultVet = activeStaffUser?.full_name || (activeRole === 'Vet' ? 'Dr. Wekesa (Veterinary Officer)' : 'Veterinary Officer');
      setHealthVetName(defaultVet);
      setHealthCheckupDate(new Date().toISOString().split('T')[0]);
      if (medications && medications.length > 0) {
        setHealthMedId(medications[0].id);
        const unit = medications[0].unit || 'ml';
        setHealthMedDosePerAnimal(`2 ${unit}`);
      } else {
        setHealthMedId('');
        setHealthMedDosePerAnimal('2 ml');
      }
      setHealthRoute('Intramuscular (IM)');
      setIsHealthLogModalOpen(true);
    }
  };

  // Preselect animal for clinical health checkup when navigated with initialGoatTag
  useEffect(() => {
    if (!initialGoatTag) return;
    if (normalizeTab(initialTab) !== 'health_records') return;
    const cleanTarget = initialGoatTag.trim().toUpperCase().replace(/^#+/, '');
    if (!cleanTarget) return;

    const matchedKid = kidGoatsList.find(
      k => (k.kid_tag || '').replace(/^#+/, '').trim().toUpperCase() === cleanTarget
    );
    const matchedStaffReported = staffReportedGoatsList.find(
      g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTarget
    );
    const matchedGoat = goats.find(
      g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanTarget
    );

    if (matchedStaffReported) {
      setHealthTargetScope('staff_reported');
      setHealthStaffReportedTag(matchedStaffReported.tag_number.replace(/^#+/, ''));
    } else if (matchedKid && !matchedGoat) {
      setHealthTargetScope('kids');
      setHealthKidTag(matchedKid.kid_tag.replace(/^#+/, ''));
    } else {
      setHealthTargetScope('specific_goat');
      setHealthGoatTag(matchedGoat ? matchedGoat.tag_number.replace(/^#+/, '') : cleanTarget);
    }

    setHealthTreatmentType('');
    setHealthCondition('');
    setHealthMedSource('store');
    setHealthManualMedName('');
    setHealthStatus('Healthy');
    setHealthNotes('');
    const defaultVet = activeStaffUser?.full_name || (activeRole === 'Vet' ? 'Dr. Wekesa (Veterinary Officer)' : 'Veterinary Officer');
    setHealthVetName(defaultVet);
    setHealthCheckupDate(new Date().toISOString().split('T')[0]);
    if (medications && medications.length > 0) {
      setHealthMedId(medications[0].id);
      const unit = medications[0].unit || 'ml';
      setHealthMedDosePerAnimal(`2 ${unit}`);
    } else {
      setHealthMedId('');
      setHealthMedDosePerAnimal('2 ml');
    }
    setHealthRoute('Intramuscular (IM)');
    setIsHealthLogModalOpen(true);
  }, [initialTab, initialGoatTag]);

  // -------------------------------------------------------------
  // MORTALITY REGISTRY & HERD SURVIVAL CALCULATIONS (<8% ANNUAL TARGET)
  // -------------------------------------------------------------
  const totalHerdRegistered = goats.length;
  const activeGoats = goats.filter(g => g.status !== 'Dead' && g.status !== 'Sold');
  const deceasedGoats = goats.filter(g => g.status === 'Dead');

  // Unified mortality list: includes all records from the persistent mortalities collection + any deceased herd goats
  const mortalityList = useMemo(() => {
    const list: Array<{
      id: string;
      goat_id: string;
      name?: string;
      breed: string;
      gender: string;
      death_date: string;
      death_cause: string;
      death_notes: string;
      death_examiner: string;
      death_age: string;
      death_weight_kg?: number;
      goatRecordId?: string;
      healthRecordId?: string;
      is_attended: boolean;
      reported_by?: string;
      sighting_notes?: string;
      purchase_price?: number;
      financial_loss?: number;
      raw_goat_id?: string;
    }> = [];

    const recordedTags = new Set<string>();

    // 1. Primary Source: first-class mortalities records from database
    mortalities.forEach(m => {
      const cleanTag = (m.goat_id || '').trim().toUpperCase();
      if (cleanTag) recordedTags.add(cleanTag);
      const goatMatch = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanTag || g.id === m.goat_id);

      // Resolve human tag: prefer authentic tag number over internal database keys
      let resolvedTag = m.goat_id;
      if (goatMatch?.tag_number && !/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(goatMatch.tag_number)) {
        resolvedTag = goatMatch.tag_number;
      } else if (/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(resolvedTag)) {
        if (m.goat_name && !/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(m.goat_name)) {
          resolvedTag = m.goat_name;
        } else if (goatMatch?.name && !/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(goatMatch.name)) {
          resolvedTag = goatMatch.name;
        }
      }

      const isAttended = m.is_attended !== undefined
        ? m.is_attended
        : Boolean(m.death_examiner && m.death_examiner !== '—' && !m.death_examiner.toLowerCase().includes('pending'));

      list.push({
        id: m.id,
        goat_id: resolvedTag,
        raw_goat_id: m.goat_id,
        name: m.goat_name || goatMatch?.name,
        breed: m.breed || goatMatch?.breed || 'Recorded Deceased',
        gender: m.gender || goatMatch?.gender || 'Unknown',
        death_date: m.death_date,
        death_cause: m.death_cause,
        death_notes: m.death_notes || '—',
        death_examiner: m.death_examiner || '—',
        death_age: m.death_age || goatMatch?.death_age || '—',
        death_weight_kg: m.death_weight_kg != null ? m.death_weight_kg : goatMatch?.death_weight_kg,
        goatRecordId: goatMatch?.id,
        is_attended: isAttended,
        reported_by: m.reported_by || goatMatch?.death_reported_by,
        sighting_notes: m.sighting_notes || goatMatch?.death_sighting_notes,
        purchase_price: m.purchase_price || goatMatch?.purchase_price,
        financial_loss: m.financial_loss || m.purchase_price || goatMatch?.purchase_price,
      });
    });

    // 2. Also backfill any goat registered as Dead in the herd not yet in mortalities
    deceasedGoats.forEach(g => {
      const cleanTag = (g.tag_number || '').trim().toUpperCase();
      // Skip internal database keys
      if (/^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(cleanTag)) return;
      if (cleanTag && recordedTags.has(cleanTag)) return;
      recordedTags.add(cleanTag);

      let ageText = g.death_age || '';
      if (!ageText && g.dob) {
        const birth = new Date(g.dob);
        const death = g.death_date ? new Date(g.death_date) : new Date();
        const diffDays = Math.max(0, Math.floor((death.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24)));
        if (diffDays < 60) {
          ageText = `${diffDays} days (Kid)`;
        } else if (diffDays < 730) {
          ageText = `${Math.floor(diffDays / 30)} months`;
        } else {
          ageText = `${(diffDays / 365).toFixed(1)} yrs`;
        }
      }

      const isAttended = !g.awaiting_vet_confirmation && Boolean(g.death_examiner && g.death_examiner !== '—');

      list.push({
        id: `dead-goat-${g.id}`,
        goat_id: g.tag_number || 'Unknown',
        name: g.name,
        breed: g.breed || 'Unknown',
        gender: g.gender || 'Unknown',
        death_date: g.death_date || new Date().toISOString().split('T')[0],
        death_cause: g.death_cause || 'Unknown',
        death_notes: g.death_notes || '—',
        death_examiner: g.death_examiner || '—',
        death_age: ageText || '—',
        death_weight_kg: g.death_weight_kg,
        goatRecordId: g.id,
        is_attended: isAttended,
        reported_by: g.death_reported_by,
        sighting_notes: g.death_sighting_notes,
        purchase_price: g.purchase_price,
        financial_loss: g.purchase_price,
      });
    });

    // 3. Unattended Staff-Reported Deaths awaiting vet verification
    staffReportedDeaths.forEach(g => {
      const cleanTag = (g.tag_number || '').trim().toUpperCase();
      if (cleanTag && recordedTags.has(cleanTag)) return;
      recordedTags.add(cleanTag);

      list.push({
        id: `awaiting-goat-${g.id}`,
        goat_id: g.tag_number || 'Unknown',
        name: g.name,
        breed: g.breed || 'Unknown',
        gender: g.gender || 'Unknown',
        death_date: g.death_reported_at ? g.death_reported_at.split('T')[0] : new Date().toISOString().split('T')[0],
        death_cause: 'Awaiting Vet Confirmation',
        death_notes: g.death_sighting_notes || 'Reported by staff. Awaiting post-mortem examination.',
        death_examiner: 'Pending Doctor Feedback',
        death_age: '—',
        death_weight_kg: g.death_weight_kg,
        goatRecordId: g.id,
        is_attended: false,
        reported_by: g.death_reported_by,
        sighting_notes: g.death_sighting_notes,
        purchase_price: g.purchase_price,
        financial_loss: g.purchase_price,
      });
    });

    return list.sort((a, b) => new Date(b.death_date).getTime() - new Date(a.death_date).getTime());
  }, [mortalities, deceasedGoats, staffReportedDeaths, goats]);

  // Annual mortality calculation: based on all confirmed mortality records in the registry
  const totalDeceasedCount = mortalityList.length;
  const annualMortalityRate = totalHerdRegistered > 0
    ? Number(((totalDeceasedCount / totalHerdRegistered) * 100).toFixed(1))
    : 0;

  const herdSurvivalRate = Number((100 - annualMortalityRate).toFixed(1));

  // Kid vs Adult mortality breakdown
  const kidDeceasedCount = mortalityList.filter(m => {
    return (m.death_age && (m.death_age.toLowerCase().includes('kid') || m.death_age.toLowerCase().includes('day')));
  }).length;

  const adultDeceasedCount = Math.max(0, totalDeceasedCount - kidDeceasedCount);

  // Annual Target: < 8%
  const isMeetingTarget = annualMortalityRate <= 8.0;
  const isExcellent = annualMortalityRate <= 5.0;

  // Primary Causes of Death tally
  const causeBreakdown = useMemo(() => {
    const counts: Record<string, number> = {
      'Pneumonia': 0,
      'Enterotoxemia (Pulpy Kidney)': 0,
      'Parasites / Anemia': 0,
      'Dystocia (Kidding)': 0,
      'Bloat': 0,
      'Trauma / Injury': 0,
      'Unknown / Other': 0,
    };

    mortalityList.forEach(m => {
      const cause = m.death_cause || '';
      if (cause.toLowerCase().includes('pneumonia') || cause.toLowerCase().includes('respiratory')) counts['Pneumonia']++;
      else if (cause.toLowerCase().includes('enterotoxemia') || cause.toLowerCase().includes('pulpy kidney')) counts['Enterotoxemia (Pulpy Kidney)']++;
      else if (cause.toLowerCase().includes('worm') || cause.toLowerCase().includes('parasite') || cause.toLowerCase().includes('anemia')) counts['Parasites / Anemia']++;
      else if (cause.toLowerCase().includes('dystocia') || cause.toLowerCase().includes('kidding')) counts['Dystocia (Kidding)']++;
      else if (cause.toLowerCase().includes('bloat') || cause.toLowerCase().includes('acidosis')) counts['Bloat']++;
      else if (cause.toLowerCase().includes('trauma') || cause.toLowerCase().includes('injury') || cause.toLowerCase().includes('predator')) counts['Trauma / Injury']++;
      else counts['Unknown / Other']++;
    });

    return counts;
  }, [mortalityList]);

  // Clinical view mode: 'active' (Default: Active clinical cases needing medical care) vs 'history' (Resolved, treated & discharged)
  const [clinicalViewMode, setClinicalViewMode] = useState<'active' | 'history'>('active');

  // Active cases: Records for individual animals currently requiring active clinical care / under treatment / under observation / critical
  // Any flagged animal reported by staff is recorded here as an active case
  const activeCasesRecords = useMemo(() => {
    return health.filter(record => {
      const st = (record.status || '').toLowerCase().trim();
      const isResolved = st === 'healthy' || st === 'recovered' || st === 'deceased' || st === 'culled';
      if (isResolved) return false;

      // Herd-wide, kid cohort, or group prophylactic treatments are never individual sick cases
      const gid = (record.goat_id || '').toLowerCase();
      if (gid.includes('all herd') || gid.includes('group:') || gid.includes('kids (')) {
        return false;
      }

      // Strictly exclude sold or dead animals
      const cleanGid = (record.goat_id || '').replace(/^#+/, '').trim().toUpperCase();
      const matchedGoat = goats.find(
        g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanGid || g.id === record.goat_id
      );
      if (matchedGoat && (matchedGoat.status === 'Sold' || matchedGoat.status === 'Dead' || matchedGoat.status === 'Deceased' || Boolean(matchedGoat.death_date))) {
        return false;
      }

      return true;
    });
  }, [health, goats]);

  // Treatment History: STRICTLY for vets only, after they have examined the animals or decided to treat them
  // Excludes active staff-flagged reports awaiting veterinary examination
  const historyRecords = useMemo(() => {
    return health
      .filter(record => {
        // Exclude pending staff reports awaiting vet examination (they are active cases, not history)
        const isStaffFlaggedReport = Boolean(record.reported_by) && (!record.vet_name || record.vet_name.trim() === '');
        const st = (record.status || '').toLowerCase().trim();
        const isPendingObservation = st === 'observation' || st === 'under observation';

        if (isStaffFlaggedReport || isPendingObservation) {
          return false;
        }

        // History is strictly for vet records (vet_name present or treated/resolved)
        const hasVetIntervention = Boolean(record.vet_name && record.vet_name.trim() !== '');
        const isResolvedTreatment = st === 'healthy' || st === 'recovered' || st === 'culling';

        return hasVetIntervention || isResolvedTreatment;
      })
      .sort((a, b) => new Date(b.checkup_date).getTime() - new Date(a.checkup_date).getTime());
  }, [health]);

  const baseRecords = clinicalViewMode === 'active' ? activeCasesRecords : historyRecords;

  // Unified Health records: filtered by search and type
  const filteredRecords = useMemo(() => {
    return baseRecords.filter(record => {
      const matchesSearch =
        record.goat_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        record.condition.toLowerCase().includes(searchTerm.toLowerCase()) ||
        record.treatment.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (record.vet_name && record.vet_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (record.checkup_type && record.checkup_type.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (record.status && record.status.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (record.notes && record.notes.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (record.reported_by && record.reported_by.toLowerCase().includes(searchTerm.toLowerCase()));

      if (!matchesSearch) return false;

      if (filterType !== 'all') {
        const fLow = filterType.toLowerCase();
        const typeMatch = record.checkup_type?.toLowerCase() === fLow;
        const sLow = (record.status || '').toLowerCase();
        const statusMatch =
          sLow === fLow ||
          (fLow === 'under observation' && (sLow === 'observation' || sLow === 'under observation')) ||
          (fLow === 'under treatment' && (sLow === 'treatment' || sLow === 'under treatment')) ||
          (fLow === 'illness' && (record.checkup_type?.toLowerCase() === 'illness' || sLow.includes('sick')));
        if (!typeMatch && !statusMatch) {
          return false;
        }
      }

      return matchesDateFilter(record.checkup_date || (record as any).date, healthDateFilter);
    });
  }, [baseRecords, searchTerm, filterType, healthDateFilter]);

  // Clinical records pagination
  const [healthPage, setHealthPage] = useState<number>(1);
  const [healthPageSize, setHealthPageSize] = useState<number | 'all'>(25);

  const totalHealthPages = healthPageSize === 'all' ? 1 : Math.max(1, Math.ceil(filteredRecords.length / healthPageSize));

  useEffect(() => {
    if (healthPage > totalHealthPages) {
      setHealthPage(1);
    }
  }, [totalHealthPages, healthPage]);

  useEffect(() => {
    setHealthPage(1);
  }, [health.length, searchTerm, activeSubTab, clinicalViewMode]);

  const paginatedHealthRecords = useMemo(() => {
    if (healthPageSize === 'all') return filteredRecords;
    const start = (healthPage - 1) * healthPageSize;
    return filteredRecords.slice(start, start + healthPageSize);
  }, [filteredRecords, healthPage, healthPageSize]);

  // Open Add Mortality Modal
  const handleOpenAddMortality = () => {
    setEditingMortalityItem(null);
    setMortalityGoatTag('');
    setMortalityDate(new Date().toISOString().split('T')[0]);
    setMortalityCause('Pneumonia');
    setMortalityCustomCause('');
    setMortalityExaminer('Dr. Wekesa (Attending Vet)');
    setMortalityAge('');
    setMortalityWeight('');
    setMortalityNotes('');
    setIsMortalityModalOpen(true);
  };

  // Open Edit Mortality Modal
  const handleOpenEditMortality = (item: any) => {
    setEditingMortalityItem(item);
    setMortalityGoatTag(item.goat_id);
    setMortalityDate(item.death_date && item.death_date !== 'Not recorded' ? item.death_date : new Date().toISOString().split('T')[0]);
    
    const standardCauses = [
      'Pneumonia',
      'Enterotoxemia (Pulpy Kidney)',
      'Parasites / Barber Pole (Anemia)',
      'Coccidiosis (Scours)',
      'Dystocia / Kidding Complication',
      'Bloat / Acidosis',
      'Trauma / Predator / Injury',
      'Neonatal Starvation / Weak Kid',
      'Caprine Arthritis Encephalitis (CAE)',
      'Caseous Lymphadenitis (CL)',
      'Old Age / Natural',
      'Unknown / Sudden Death',
    ];

    if (standardCauses.includes(item.death_cause)) {
      setMortalityCause(item.death_cause);
      setMortalityCustomCause('');
    } else {
      setMortalityCause('Other');
      setMortalityCustomCause(item.death_cause || '');
    }

    setMortalityExaminer(item.death_examiner !== '—' ? item.death_examiner : '');
    setMortalityAge(item.death_age !== '—' ? item.death_age : '');
    setMortalityWeight(item.death_weight_kg || '');
    setMortalityNotes(item.death_notes !== '—' ? item.death_notes : '');
    setIsMortalityModalOpen(true);
  };

  // Current selected goat in mortality modal
  const currentMortalityGoat = useMemo(() => {
    if (!mortalityGoatTag.trim()) return null;
    const clean = mortalityGoatTag.replace(/^#+/, '').trim().toUpperCase();
    return (
      goats.find(
        g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === clean || g.id === clean
      ) || null
    );
  }, [goats, mortalityGoatTag]);

  // Keep mortalityAge automatically synced whenever goat or death date changes
  useEffect(() => {
    if (currentMortalityGoat?.dob) {
      const computed = computeAgeAtDeath(currentMortalityGoat.dob, mortalityDate);
      if (computed) {
        setMortalityAge(computed);
      }
    }
  }, [currentMortalityGoat, mortalityDate]);

  // Determine age and auto-fill when selecting an active goat
  const handleSelectMortalityGoat = (tag: string) => {
    setMortalityGoatTag(tag);
    const clean = tag.replace(/^#+/, '').trim().toUpperCase();
    const selectedGoat = goats.find(
      g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === clean || g.id === clean
    );
    if (selectedGoat) {
      if (selectedGoat.dob) {
        const computed = computeAgeAtDeath(selectedGoat.dob, mortalityDate);
        if (computed) {
          setMortalityAge(computed);
        }
      }
      if (selectedGoat.weight_kg) {
        setMortalityWeight(String(selectedGoat.weight_kg));
      }
    }
  };

  // Search filtered mortality records
  const filteredMortalityList = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return mortalityList.filter(item => {
      if (!matchesDateFilter(item.death_date || (item as any).created_at, mortalityDateFilter)) {
        return false;
      }
      if (!term) return true;
      return (
        item.goat_id.toLowerCase().includes(term) ||
        (item.name && item.name.toLowerCase().includes(term)) ||
        item.death_cause.toLowerCase().includes(term) ||
        item.death_examiner.toLowerCase().includes(term) ||
        item.death_notes.toLowerCase().includes(term) ||
        item.breed.toLowerCase().includes(term)
      );
    });
  }, [mortalityList, searchTerm, mortalityDateFilter]);

  // Mortality records pagination
  const [mortalityPage, setMortalityPage] = useState<number>(1);
  const [mortalityPageSize, setMortalityPageSize] = useState<number | 'all'>(25);

  const totalMortalityPages = mortalityPageSize === 'all' ? 1 : Math.max(1, Math.ceil(filteredMortalityList.length / mortalityPageSize));

  useEffect(() => {
    if (mortalityPage > totalMortalityPages) {
      setMortalityPage(1);
    }
  }, [totalMortalityPages, mortalityPage]);

  useEffect(() => {
    setMortalityPage(1);
  }, [mortalityList.length, searchTerm]);

  const paginatedMortalityList = useMemo(() => {
    if (mortalityPageSize === 'all') return filteredMortalityList;
    const start = (mortalityPage - 1) * mortalityPageSize;
    return filteredMortalityList.slice(start, start + mortalityPageSize);
  }, [filteredMortalityList, mortalityPage, mortalityPageSize]);

  // Export Mortality CSV
  const handleExportMortalityCSV = () => {
    if (mortalityList.length === 0) {
      showToast('No mortality records to export.', 'info');
      return;
    }
    const safeCell = (v: unknown) => {
      let s = String(v ?? '');
      const t = s.trimStart();
      if (t.startsWith('=') || t.startsWith('@') || t.startsWith('\t') || t.startsWith('\r') || ((t.startsWith('+') || t.startsWith('-')) && !/^[+-]?\d[\d\s,.:/-]*$/.test(t))) {
        s = `'${s}`;
      }
      return `"${s.replace(/"/g, '""')}"`;
    };
    const headers = ['Tag Number', 'Name', 'Breed', 'Gender', 'Date of Death', 'Cause of Death', 'Age at Death', 'Weight (kg)', 'Attending Examiner', 'Notes'];
    const rows = mortalityList.map(item => [
      safeCell(item.goat_id),
      safeCell(item.name),
      safeCell(item.breed),
      safeCell(item.gender),
      safeCell(item.death_date),
      safeCell(item.death_cause),
      safeCell(item.death_age),
      item.death_weight_kg !== undefined ? item.death_weight_kg : '',
      safeCell(item.death_examiner),
      safeCell(item.death_notes),
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Lula_Farm_Mortality_Audit_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Mortality records exported to CSV successfully.', 'success');
  };

  // Delete Mortality Record Permanently with "Are you sure?" confirmation dialogue
  const handleDeleteMortalityRecord = (item: any) => {
    const cleanTag = (item.goat_id || '').replace(/^#+/, '');
    const isGhostTag =
      /^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(cleanTag) ||
      /^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(item.raw_goat_id || '') ||
      /^gt-[a-z0-9]{6,}-[a-z0-9]+/i.test(item.id || '');

    confirmDelete({
      title: 'Delete Record?',
      itemName: `Mortality Record: Goat ${cleanTag}`,
      message: 'Are you sure you want to delete this record? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          await runWithLoading(
            async () => {
              if (item.id.startsWith('dead-goat-')) {
                if (item.goatRecordId) {
                  if (isGhostTag) {
                    await deleteGoat(item.goatRecordId);
                  } else {
                    await updateGoat(item.goatRecordId, {
                      status: 'Active',
                      death_date: undefined,
                      death_cause: undefined,
                      death_notes: undefined,
                      death_examiner: undefined,
                      death_age: undefined,
                      death_weight_kg: undefined,
                    });
                  }
                }
              } else {
                await deleteMortality(item.id);
                if (item.goatRecordId && isGhostTag) {
                  await deleteGoat(item.goatRecordId).catch(() => {});
                }
              }
            },
            `Deleting mortality record for ${cleanTag}...`,
            'Updating herd statistics and clinical ledger'
          );
          showToast(`Mortality record for Goat ${cleanTag} deleted.`, 'success');
        } catch (err: any) {
          showToast(err?.message || 'Failed to delete mortality record.', 'error');
        }
      },
    });
  };

  // Restore Goat to Active Herd (Undo Mortality)
  const handleRestoreMortalityGoat = async (item: any) => {
    const cleanTag = item.goat_id;
    try {
      await runWithLoading(
        async () => {
          if (item.id.startsWith('dead-goat-')) {
            if (item.goatRecordId) {
              await updateGoat(item.goatRecordId, {
                status: 'Active',
                death_date: undefined,
                death_cause: undefined,
                death_notes: undefined,
                death_examiner: undefined,
                death_age: undefined,
                death_weight_kg: undefined,
              });
            }
          } else {
            await restoreMortalityGoat(item.id);
          }
        },
        `Restoring goat ${cleanTag} to active herd...`,
        'Updating herd vital records and active census'
      );

      showToast(`Goat ${cleanTag} restored to Active herd. Annual mortality rate updated.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to restore goat.', 'error');
    }
  };

  // Handle Log / Edit Mortality Submission
  const handleSaveMortality = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTag = mortalityGoatTag.trim().toUpperCase();
    if (!cleanTag) {
      showToast('Please select or enter a goat tag.', 'error');
      return;
    }

    const finalCause = mortalityCause === 'Other' && mortalityCustomCause.trim()
      ? mortalityCustomCause.trim()
      : mortalityCause;

    const finalExaminer = (mortalityExaminer || '').trim() || activeStaffUser?.full_name || (activeRole === 'Vet' ? 'Dr. Wekesa (Veterinary Officer)' : 'Veterinary Officer');

    setIsSubmittingMortality(true);
    try {
      await runWithLoading(
        async () => {
          if (editingMortalityItem) {
            if (editingMortalityItem.id.startsWith('dead-goat-') || editingMortalityItem.id.startsWith('awaiting-goat-') || !editingMortalityItem.id) {
              // Create a formal certified mortality record
              const matchedGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanTag);
              await addMortality({
                goat_id: cleanTag,
                goat_name: editingMortalityItem.name || matchedGoat?.name,
                breed: editingMortalityItem.breed || matchedGoat?.breed,
                gender: editingMortalityItem.gender || matchedGoat?.gender,
                death_date: mortalityDate,
                death_cause: finalCause,
                custom_cause: mortalityCause === 'Other' ? mortalityCustomCause : undefined,
                death_notes: mortalityNotes || undefined,
                death_examiner: finalExaminer,
                death_age: mortalityAge || undefined,
                death_weight_kg: mortalityWeight ? Number(mortalityWeight) : undefined,
                is_attended: true,
                attended_by: finalExaminer,
                attended_at: new Date().toISOString(),
                reported_by: matchedGoat?.death_reported_by,
                sighting_notes: matchedGoat?.death_sighting_notes,
              });
            } else {
              // Direct atomic update to the existing mortality record by its unique ID
              await updateMortality(editingMortalityItem.id, {
                goat_id: cleanTag,
                death_date: mortalityDate,
                death_cause: finalCause,
                custom_cause: mortalityCause === 'Other' ? mortalityCustomCause : undefined,
                death_notes: mortalityNotes || undefined,
                death_examiner: finalExaminer,
                death_age: mortalityAge || undefined,
                death_weight_kg: mortalityWeight ? Number(mortalityWeight) : undefined,
                is_attended: true,
                attended_by: finalExaminer,
                attended_at: new Date().toISOString(),
              });
            }

            const matchedGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanTag);
            if (matchedGoat) {
              await updateGoat(matchedGoat.id, {
                status: 'Dead',
                awaiting_vet_confirmation: false,
                death_cause: finalCause,
                death_notes: mortalityNotes || undefined,
                death_examiner: finalExaminer,
                death_date: mortalityDate,
                death_age: mortalityAge || undefined,
                death_weight_kg: mortalityWeight ? Number(mortalityWeight) : undefined,
                death_reported_by: undefined,
                death_sighting_notes: undefined,
              });
            }

            // Auto-complete any pending mortality verification tasks for this goat
            const cleanUpper = cleanTag.toUpperCase();
            const matchingTasks = (farmTasks || []).filter(
              t => !t.is_completed && ((t.goat_id && t.goat_id.toUpperCase() === cleanUpper) || t.title.toUpperCase().includes(cleanUpper))
            );
            for (const mt of matchingTasks) {
              try {
                await toggleTaskDone(mt.id, true, `Necropsy completed for #${cleanTag}`);
              } catch {}
            }

            showToast(`Veterinary feedback and mortality record for Goat ${cleanTag} saved successfully.`, 'success');
          } else {
            // Create new mortality record
            const matchedGoat = goats.find(g => (g.tag_number || '').trim().toUpperCase() === cleanTag);
            await addMortality({
              goat_id: cleanTag,
              goat_name: matchedGoat?.name,
              breed: matchedGoat?.breed,
              gender: matchedGoat?.gender,
              death_date: mortalityDate,
              death_cause: finalCause,
              custom_cause: mortalityCause === 'Other' ? mortalityCustomCause : undefined,
              death_notes: mortalityNotes || undefined,
              death_examiner: finalExaminer,
              death_age: mortalityAge || undefined,
              death_weight_kg: mortalityWeight ? Number(mortalityWeight) : undefined,
              is_attended: true,
              attended_by: finalExaminer,
              attended_at: new Date().toISOString(),
              reported_by: matchedGoat?.death_reported_by,
              sighting_notes: matchedGoat?.death_sighting_notes,
            });

            if (matchedGoat) {
              await updateGoat(matchedGoat.id, {
                status: 'Dead',
                awaiting_vet_confirmation: false,
                death_reported_by: undefined,
                death_sighting_notes: undefined,
                death_cause: finalCause,
                death_examiner: finalExaminer,
                death_date: mortalityDate,
                death_age: mortalityAge || undefined,
                death_weight_kg: mortalityWeight ? Number(mortalityWeight) : undefined,
                death_notes: mortalityNotes || undefined,
              });
            }

            // Auto-complete any pending mortality verification tasks for this goat
            const cleanUpper = cleanTag.toUpperCase();
            const matchingTasks = (farmTasks || []).filter(
              t => !t.is_completed && ((t.goat_id && t.goat_id.toUpperCase() === cleanUpper) || t.title.toUpperCase().includes(cleanUpper))
            );
            for (const mt of matchingTasks) {
              try {
                await toggleTaskDone(mt.id, true, `Necropsy completed for #${cleanTag}`);
              } catch {}
            }

            showToast(`Mortality record logged for Goat ${cleanTag}. Herd statistics synchronized.`, 'success');
          }
        },
        editingMortalityItem ? `Updating mortality log for ${cleanTag}...` : `Logging mortality record for ${cleanTag}...`,
        'Updating herd vital records and mortality rate'
      );

      setIsMortalityModalOpen(false);
      setEditingMortalityItem(null);
      setMortalityGoatTag('');
      setMortalityCause('Pneumonia');
      setMortalityCustomCause('');
      setMortalityExaminer('');
      setMortalityAge('');
      setMortalityWeight('');
      setMortalityNotes('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save mortality record.', 'error');
    } finally {
      setIsSubmittingMortality(false);
    }
  };

  // Handle Save Health Check & Treatment (Logged by Vet)
  const handleSaveHealthLog = async (e: React.FormEvent) => {
    e.preventDefault();

    if (healthTargetScope === 'specific_goat' && !healthGoatTag.trim()) {
      showToast('Please select a goat from the herd.', 'error');
      return;
    }

    if (healthTargetScope === 'staff_reported' && !healthStaffReportedTag.trim()) {
      showToast('Please select an animal reported by staff.', 'error');
      return;
    }

    if (!healthTreatmentType.trim()) {
      showToast('Please enter the treatment type (e.g. Deworming, Antibiotic Injection).', 'error');
      return;
    }

    if (healthMedSource === 'store' && !healthMedId) {
      showToast('Please select a medication from the farm store.', 'error');
      return;
    }

    if (healthMedSource === 'not_store' && !healthManualMedName.trim()) {
      showToast('Please enter the name of the medicine used.', 'error');
      return;
    }

    const targetDetails = getTargetDetails();

    if (targetDetails.isGroupOrHerd && targetDetails.animalCount <= 0) {
      showToast('No active living animals in the selected herd or group.', 'error');
      return;
    }

    if (!targetDetails.isGroupOrHerd && isIdentifierSoldOrDead(targetDetails.label, soldOrDeadIds)) {
      showToast(`Cannot record treatment: #${targetDetails.label} is marked as Sold or Deceased.`, 'error');
      return;
    }

    setIsSubmittingHealth(true);
    try {
      await runWithLoading(
        async () => {
          const doseMatch = (healthMedDosePerAnimal || '').toString().match(/([0-9]+(?:\.[0-9]+)?)/);
          const dosePerAnimalNum = doseMatch ? parseFloat(doseMatch[1]) : 1;
          const totalDeductQty = Number((dosePerAnimalNum * targetDetails.animalCount).toFixed(2));

          let finalTreatmentSummary = '';

          // 1. Store inventory deduction if drug was from store
          if (healthMedSource === 'store' && selectedHealthMedication) {
            if (totalDeductQty > selectedHealthMedication.quantity) {
              throw new Error(
                `Insufficient store stock: Need ${totalDeductQty} ${selectedHealthMedication.unit} for ${targetDetails.animalCount} animals, but only ${selectedHealthMedication.quantity} ${selectedHealthMedication.unit} are available in store.`
              );
            }

            const newStock = Math.max(0, Number((selectedHealthMedication.quantity - totalDeductQty).toFixed(2)));
            await updateMedication(selectedHealthMedication.id, { quantity: newStock });

            const medDesc = `${selectedHealthMedication.name} (${healthMedDosePerAnimal.trim()}/animal, ${healthRoute})`;
            finalTreatmentSummary = `${healthTreatmentType.trim()}: ${medDesc}`;

            await logActivity(
              `Veterinary Treatment: Dispensed ${totalDeductQty} ${selectedHealthMedication.unit} of ${selectedHealthMedication.name} from store for ${targetDetails.label}`,
              'Health'
            );
          } else {
            // Not from store (vet external / manual drug)
            const medDesc = `${healthManualMedName.trim()} (${healthMedDosePerAnimal.trim()}/animal, ${healthRoute})`;
            finalTreatmentSummary = `${healthTreatmentType.trim()}: ${medDesc}`;
          }

          // 2. Animal Status Rules:
          // CRITICAL: When target is All Herd or Specific Group, the goat status is NOT changed to under treatment!
          const recordStatus: HealthRecord['status'] = targetDetails.isGroupOrHerd
            ? (healthStatus === 'Culling' ? 'Culling' : 'Healthy')
            : (healthStatus as any);

          // 3. Update individual goat record only if treating a specific animal or staff-reported goat
          if (!targetDetails.isGroupOrHerd && targetDetails.goat) {
            const nextStatus: GoatRecord['status'] = targetDetails.goat.status === 'Quarantine' && healthStatus !== 'Culling'
              ? 'Quarantine'
              : healthStatus === 'Healthy'
              ? 'Active'
              : (healthStatus as any);

            await updateGoat(targetDetails.goat.id, {
              status: nextStatus,
              awaiting_vet_confirmation: false,
            });
          }

          // 4. Save Treatment record into health ledger
          await addHealth({
            goat_id: targetDetails.label,
            condition: healthCondition.trim() || (targetDetails.isGroupOrHerd ? 'Herd Health Prophylaxis' : 'Clinical Health Check'),
            treatment: finalTreatmentSummary,
            checkup_date: healthCheckupDate,
            checkup_type: healthTreatmentType.trim(),
            status: recordStatus,
            notes: healthNotes.trim() || undefined,
            reported_by: activeStaffUser?.full_name || 'Veterinary Officer',
            vet_name: healthVetName.trim() || activeStaffUser?.full_name || 'Dr. Wekesa (Veterinary Officer)',
          });

          // 4b. If treating an individual animal, resolve any pending staff observation report for that animal
          if (!targetDetails.isGroupOrHerd && targetDetails.goat) {
            const cleanTargetTag = targetDetails.goat.tag_number.replace(/^#+/, '').trim().toUpperCase();
            const pendingStaffReports = health.filter(h => {
              const hTag = (h.goat_id || '').replace(/^#+/, '').trim().toUpperCase();
              return (hTag === cleanTargetTag || h.goat_id === targetDetails.goat?.id) &&
                     (!h.vet_name || h.vet_name.trim() === '') &&
                     (h.status === 'Observation' || (h.status as any) === 'Under Observation');
            });
            for (const pending of pendingStaffReports) {
              await updateHealth(pending.id, {
                status: recordStatus,
                vet_name: healthVetName.trim() || activeStaffUser?.full_name || 'Dr. Wekesa (Veterinary Officer)',
                treatment: finalTreatmentSummary,
              });
            }
          }
        },
        `Recording treatment for ${targetDetails.label}...`,
        'Updating veterinary treatment ledger'
      );

      // 5. Navigate directly to Treatment History
      setClinicalViewMode('history');
      setFilterType('all');
      setHealthPage(1);
      setIsHealthLogModalOpen(false);

      const storeStockMsg = healthMedSource === 'store' && selectedHealthMedication ? ` (${selectedHealthMedication.name} store stock deducted)` : '';
      showToast(`Treatment recorded directly to Treatment History for ${targetDetails.label}.${storeStockMsg}`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save health record.', 'error');
    } finally {
      setIsSubmittingHealth(false);
    }
  };

  return (
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-5 space-y-4 sm:space-y-5">
      {/* Page Header with Tab-Specific Action Button (Hidden on quarantine and vaccination tabs which render their own matching headers) */}
      {activeSubTab !== 'quarantine' && activeSubTab !== 'vaccinations' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="p-2 rounded-xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 transition-colors shadow-2xs cursor-pointer shrink-0 inline-flex items-center justify-center"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <h2 className="text-[22px] sm:text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                {activeSubTab === 'health_records' && 'Health records'}
                {activeSubTab === 'mortality' && 'Mortality Records'}
              </h2>
              <p className="text-stone-600 dark:text-stone-400 text-sm mt-0.5 max-w-2xl font-normal">
                {activeSubTab === 'health_records' && 'All health checkup events, medical treatments, clinical cases, and observation records.'}
                {activeSubTab === 'mortality' && 'Herd mortality and post-mortem clinical records.'}
              </p>
            </div>
          </div>

          {/* Tab-Specific Action Button */}
          <div className="flex items-center gap-2 flex-wrap">
            {activeSubTab === 'mortality' ? (
              activeRole !== 'Vet' && (
                <button
                  type="button"
                  id="btn-log-mortality-event"
                  onClick={handleOpenAddMortality}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-white" />
                  <span>Record Mortality</span>
                </button>
              )
            ) : (
              <>
                <OwnerExportMenu
                  compact
                  onExportPDF={async () => {
                    if (filteredRecords.length === 0) {
                      showToast('No health records match the current filter.', 'info');
                      return;
                    }
                    const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                    const isActive = clinicalViewMode === 'active';
                    const ok = await exportBrandedSectionPDF({
                      title: isActive ? 'ACTIVE CLINICAL HEALTH CASES' : 'CLINICAL TREATMENT HISTORY',
                      subtitle: `${filteredRecords.length} record(s)`,
                      orientation: 'landscape',
                      farmName: resolvedFarmName,
                      userEmail: user?.email || 'farmlula7@gmail.com',
                      farmLocation: user?.location || 'Sidindi, Kenya',
                      farmLogo: user?.logo_url,
                      filename: isActive ? 'active_clinical_cases' : 'health_treatment_history',
                      sections: [
                        {
                          headers: ['NO', 'DATE', 'ANIMAL TAG', 'CHECKUP TYPE', 'CONDITION / DIAGNOSIS', 'TREATMENT / DRUG', 'VET / REPORTED BY', 'STATUS', 'NOTES'],
                          rows: filteredRecords.map((r, idx) => [
                            idx + 1,
                            r.checkup_date || r.date || '—',
                            String(r.goat_id || '—').replace(/^#+/, ''),
                            r.checkup_type || r.type || 'Routine',
                            r.condition || r.diagnosis || '—',
                            r.treatment || '—',
                            r.vet_name || r.veterinarian || r.reported_by || '—',
                            r.status || 'Active',
                            r.notes || '—',
                          ]),
                          statusColumnIndexes: [7],
                          centerAlignColumnIndexes: [0, 1],
                        },
                      ],
                    });
                    if (ok) showToast(`Exported ${filteredRecords.length} health records to PDF.`, 'success');
                  }}
                  onExportExcel={async () => {
                    if (filteredRecords.length === 0) {
                      showToast('No health records match the current filter.', 'info');
                      return;
                    }
                    const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                    const isActive = clinicalViewMode === 'active';
                    const ok = await downloadBrandedExcel({
                      farmName: resolvedFarmName,
                      filename: isActive ? 'active_clinical_cases' : 'health_treatment_history',
                      sheets: [
                        {
                          sheetName: isActive ? 'Active Cases' : 'Treatment History',
                          title: isActive ? 'Active Clinical Health Cases' : 'Clinical Health & Treatment History',
                          columns: [
                            { header: 'No', width: 7, align: 'center' },
                            { header: 'Checkup Date', width: 14, align: 'center' },
                            { header: 'Animal Tag', width: 16, align: 'left', bold: true },
                            { header: 'Checkup Type', width: 18, align: 'left' },
                            { header: 'Condition / Diagnosis', width: 28, align: 'left' },
                            { header: 'Treatment / Medication', width: 28, align: 'left' },
                            { header: 'Vet / Reported By', width: 22, align: 'left' },
                            { header: 'Status', width: 16, align: 'left', statusStyled: true },
                            { header: 'Notes', width: 32, align: 'left' },
                          ],
                          rows: filteredRecords.map((r, idx) => [
                            idx + 1,
                            r.checkup_date || r.date || '—',
                            String(r.goat_id || '—').replace(/^#+/, ''),
                            r.checkup_type || r.type || 'Routine',
                            r.condition || r.diagnosis || '—',
                            r.treatment || '—',
                            r.vet_name || r.veterinarian || r.reported_by || '—',
                            r.status || 'Active',
                            r.notes || '—',
                          ]),
                        },
                      ],
                    });
                    if (ok) showToast(`Exported ${filteredRecords.length} health records to Excel (.xlsx).`, 'success');
                  }}
                />
                {activeRole !== 'Vet' && (
                  <button
                    type="button"
                    id="btn-log-health-event"
                    onClick={handleOpenActiveActionModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0F6E56] hover:bg-[#085041] text-white font-bold text-xs rounded-lg shadow-xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-white" />
                    <span>Log Health Event</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 1: MORTALITY REGISTRY & PREVENTATIVE MANAGEMENT                 */}
      {/* ========================================================================= */}
      {activeSubTab === 'mortality' && (
        <div className="space-y-4 sm:space-y-5">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl shadow-2xs overflow-hidden grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-stone-100 dark:divide-stone-800">
            <div className="px-3.5 py-2.5 sm:p-4">
              <span className="text-[10.5px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wide block">
                Annual Mortality
              </span>
              <div className="text-lg sm:text-2xl font-black text-black dark:text-white font-mono tabular-nums mt-0.5">
                {annualMortalityRate}%
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {totalDeceasedCount} of {totalHerdRegistered} head
              </p>
            </div>

            <div className="px-3.5 py-2.5 sm:p-4">
              <span className="text-[10.5px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wide block">
                Herd Survival
              </span>
              <div className="text-lg sm:text-2xl font-black text-black dark:text-white font-mono tabular-nums mt-0.5">
                {herdSurvivalRate}%
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {activeGoats.length} active goats
              </p>
            </div>

            <div className="px-3.5 py-2.5 sm:p-4">
              <span className="text-[10.5px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wide block">
                Adult Mortality
              </span>
              <div className="text-lg sm:text-2xl font-black text-black dark:text-white font-mono tabular-nums mt-0.5">
                {adultDeceasedCount} <span className="text-xs font-semibold text-stone-500 font-sans">head</span>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Mature does &amp; bucks
              </p>
            </div>

            <div className="px-3.5 py-2.5 sm:p-4">
              <span className="text-[10.5px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wide block">
                Kid Loss
              </span>
              <div className="text-lg sm:text-2xl font-black text-amber-600 dark:text-amber-400 font-mono tabular-nums mt-0.5">
                {kidDeceasedCount} <span className="text-xs font-semibold text-stone-500 font-sans">kids</span>
              </div>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Under 90 days
              </p>
            </div>
          </div>

        {staffReportedDeaths.length > 0 && (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 shadow-sm space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <h4 className="font-bold text-xs sm:text-sm text-black dark:text-stone-100">
                  Staff Reported Deaths Awaiting Vet Verification ({staffReportedDeaths.length})
                </h4>
              </div>
              <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                Requires Clinical Necropsy
              </span>
            </div>

            <div className="rounded-xl bg-white dark:bg-[#131F1A] border border-amber-200 dark:border-amber-800 overflow-hidden divide-y divide-stone-100 dark:divide-stone-800/80">
              {staffReportedDeaths.map(goat => (
                <div
                  key={goat.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono font-bold text-sm text-black dark:text-stone-100">
                        {goat.tag_number.replace(/^#+/, '')}
                      </span>
                      <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                        · Awaiting Vet
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                      {goat.breed} · Grp {goat.group || 'A'} · By {goat.death_reported_by || 'Staff'}
                      {goat.death_sighting_notes ? ` · ${goat.death_sighting_notes}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isVet ? (
                      <button
                        type="button"
                        onClick={() => {
                          const todayDate = new Date().toISOString().split('T')[0];
                          const autoAge = computeAgeAtDeath(goat.dob, todayDate);
                          setEditingMortalityItem({
                            id: '',
                            goat_id: goat.tag_number,
                            name: goat.name,
                            breed: goat.breed,
                            gender: goat.gender,
                            goatRecordId: goat.id,
                            death_date: todayDate,
                            death_cause: 'Acute Pneumonia (PPR / Pasteurellosis)',
                            death_notes: goat.death_sighting_notes || '',
                            death_examiner: activeStaffUser?.full_name || 'Dr. Wekesa (Veterinary Officer)',
                            death_age: autoAge,
                            death_weight_kg: goat.weight_kg,
                          });
                          setMortalityGoatTag(goat.tag_number);
                          setMortalityDate(todayDate);
                          setMortalityNotes(goat.death_sighting_notes || '');
                          if (autoAge) setMortalityAge(autoAge);
                          if (goat.weight_kg) setMortalityWeight(String(goat.weight_kg));
                          setIsMortalityModalOpen(true);
                        }}
                        className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer shadow-2xs"
                      >
                        Attend
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setViewingMortalityItem({
                            id: `awaiting-${goat.id}`,
                            goat_id: goat.tag_number,
                            name: goat.name,
                            breed: goat.breed || 'Goat',
                            gender: goat.gender || 'Female',
                            death_date: goat.death_reported_at ? goat.death_reported_at.split('T')[0] : new Date().toISOString().split('T')[0],
                            death_cause: 'Awaiting Vet Confirmation',
                            death_notes: goat.death_sighting_notes || 'Reported by staff. Awaiting post-mortem examination.',
                            death_examiner: 'Pending Doctor Feedback',
                            death_age: '—',
                            death_weight_kg: goat.death_weight_kg,
                            is_attended: false,
                            reported_by: goat.death_reported_by,
                            sighting_notes: goat.death_sighting_notes,
                            purchase_price: goat.purchase_price,
                          });
                        }}
                        className="min-h-[34px] px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-black dark:text-stone-200 font-bold text-xs cursor-pointer"
                      >
                        Details
                      </button>
                    )}

                    {isOwner && (
                      <button
                        type="button"
                        onClick={async () => {
                          await updateGoat(goat.id, {
                            status: 'Active',
                            awaiting_vet_confirmation: false,
                            death_reported_by: undefined,
                            death_sighting_notes: undefined,
                          });
                          showToast(`False alarm cleared for ${goat.tag_number.replace(/^#+/, '')}. Goat restored to Active herd.`, 'info');
                        }}
                        className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-700 dark:text-stone-300 font-semibold text-xs cursor-pointer"
                      >
                        Restore
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-black dark:text-white flex items-center gap-2 flex-wrap">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Mortality Registry &amp; Cause of Death Logs</span>
                <span className="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 rounded-full bg-stone-100 dark:bg-stone-800 text-black dark:text-white border border-white dark:border-stone-700 font-mono font-normal">
                  {mortalityList.length} recorded
                </span>
              </h3>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <PeriodFilterControls
                value={mortalityDateFilter}
                onApply={setMortalityDateFilter}
                idPrefix="mortality-period"
              />
              <div className="relative w-full sm:w-52">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search tag, cause, vet..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-stone-50 dark:bg-[#0F1B16] border border-stone-300 dark:border-stone-700 rounded-xl text-black dark:text-white focus:outline-hidden focus:ring-2 focus:ring-stone-400"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 text-xs"
                  >
                    ×
                  </button>
                )}
              </div>

              {isOwner && (
                <OwnerExportMenu
                  compact
                  onExportPDF={async () => {
                    const targetList = filteredMortalityList.length > 0 ? filteredMortalityList : mortalityList;
                    if (targetList.length === 0) {
                      showToast('No mortality records to export.', 'info');
                      return;
                    }
                    const resolvedFarmName = user?.farm_name || farmName || 'Lula Farm';
                    const ok = await exportMortalityPDF({
                      mortalities: targetList,
                      farmName: resolvedFarmName,
                      userEmail: user?.email || 'farmlula7@gmail.com',
                      farmLocation: user?.location || 'Sidindi, Kenya',
                      farmLogo: user?.logo_url,
                      filename: 'mortality_registry',
                    });
                    if (ok) showToast(`Exported ${targetList.length} mortality records to PDF.`, 'success');
                  }}
                  onExportExcel={async () => {
                    const targetList = filteredMortalityList.length > 0 ? filteredMortalityList : mortalityList;
                    if (targetList.length === 0) {
                      showToast('No mortality records to export.', 'info');
                      return;
                    }
                    const success = await downloadMortalityExcel(targetList, user?.farm_name || farmName || 'Lula Farm');
                    if (success) {
                      showToast(`Exported ${targetList.length} mortality records to Excel (.xlsx) matching official template.`, 'success');
                    }
                  }}
                  onExportCSV={handleExportMortalityCSV}
                />
              )}

              <button
                type="button"
                onClick={handleOpenAddMortality}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Log Mortality Event</span>
              </button>
            </div>
          </div>

            {filteredMortalityList.length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-stone-50 dark:bg-stone-850 border border-dashed border-stone-300 dark:border-stone-700 space-y-2">
                <ShieldCheck className="w-8 h-8 text-black dark:text-white mx-auto" />
                <h4 className="text-sm font-bold text-black dark:text-white">
                  {searchTerm ? 'No matching mortality records found' : 'Zero Mortalities Recorded'}
                </h4>
                <p className="text-xs text-stone-500 max-w-md mx-auto">
                  {searchTerm
                    ? `No deceased goat records match "${searchTerm}". Clear search to view all.`
                    : 'No deaths have been recorded in Lula Farm. The current mortality rate is 0.0%, well below the 8.0% annual maximum.'}
                </p>
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="mt-2 text-xs font-bold text-rose-600 hover:underline"
                  >
                    Clear Filter
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="lg:hidden rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800/80 overflow-hidden">
                  {paginatedMortalityList.map(item => {
                    const isExpanded = !!expandedMortalityIds[item.id];
                    return (
                      <div
                        key={item.id}
                        className="px-3.5 py-2.5 bg-white dark:bg-[#131F1A]"
                      >
                        <div className="flex items-center justify-between gap-2.5">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-black dark:text-white font-mono">
                                {item.goat_id?.replace(/^#+/, '')}
                              </span>
                              {item.name && item.name !== item.goat_id ? (
                                <span className="text-xs text-stone-500 dark:text-stone-400">
                                  {item.name}
                                </span>
                              ) : null}
                              <span
                                className={`text-[11px] font-bold ${
                                  item.is_attended
                                    ? 'text-stone-600 dark:text-stone-300'
                                    : 'text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                · {item.is_attended ? 'Attended' : 'Pending'}
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                              {item.breed || 'Goat'} · <span className="font-mono tabular-nums">{item.death_date}</span> · <span className="text-rose-700 dark:text-rose-400 font-medium">{item.death_cause || '—'}</span>
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {isVet && !item.is_attended ? (
                              <button
                                type="button"
                                onClick={() => handleOpenEditMortality(item)}
                                className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                              >
                                Attend
                              </button>
                            ) : !isVet ? (
                              <button
                                type="button"
                                onClick={() => setViewingMortalityItem(item)}
                                className="min-h-[34px] px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-black dark:text-white text-xs font-bold cursor-pointer"
                              >
                                Details
                              </button>
                            ) : null}

                            <button
                              type="button"
                              onClick={() => toggleMortalityExpand(item.id)}
                              aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                              className="p-1.5 rounded-lg text-stone-500 hover:text-black dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-2.5 pt-2.5 border-t border-dashed border-stone-200 dark:border-stone-800 space-y-2.5 text-xs">
                            <div className="grid grid-cols-2 gap-2 text-stone-600 dark:text-stone-300">
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Date of Death</span>
                                <span className="font-mono font-medium text-black dark:text-white mt-0.5 block">
                                  {item.death_date || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Age at Death</span>
                                <span className="font-mono font-medium text-black dark:text-white mt-0.5 block">
                                  {item.death_age || '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Weight (kg)</span>
                                <span className="font-mono font-medium text-black dark:text-white mt-0.5 block">
                                  {item.death_weight_kg !== undefined && item.death_weight_kg !== null ? `${item.death_weight_kg} kg` : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-stone-400 text-[10px] uppercase block">Examiner / Vet</span>
                                <span className="font-medium text-stone-800 dark:text-stone-200 mt-0.5 block truncate">
                                  {item.death_examiner || 'Pending confirmation'}
                                </span>
                              </div>
                            </div>

                            {item.death_notes && (
                              <div className="text-xs text-stone-600 dark:text-stone-300 bg-stone-50 dark:bg-stone-800/60 p-2.5 rounded-xl">
                                <span className="text-stone-400 text-[10px] uppercase block mb-0.5">Post-Mortem Notes</span>
                                <p className="leading-relaxed">{item.death_notes}</p>
                              </div>
                            )}

                            {(isOwner || !isVet) && (
                              <div className="flex items-center justify-between gap-1 pt-2 border-t border-stone-100 dark:border-stone-800">
                                <div className="flex items-center gap-1.5">
                                  {!isVet && (
                                    <button
                                      type="button"
                                      onClick={() => setViewingMortalityItem(item)}
                                      className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5" />
                                      <span>Necropsy</span>
                                    </button>
                                  )}

                                  {isOwner && (
                                    <button
                                      type="button"
                                      onClick={() => handleRestoreMortalityGoat(item)}
                                      className="px-2.5 py-1.5 rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-amber-700 dark:text-amber-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>Restore</span>
                                    </button>
                                  )}
                                </div>

                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMortalityRecord(item)}
                                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs cursor-pointer"
                                    title="Delete Mortality Record"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="hidden lg:block overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto rounded-xl border border-white dark:border-stone-800 shadow-2xs">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white">
                      <tr className="bg-[#0F6E56] text-white font-bold">
                        <th className="py-3 px-3.5 text-white font-bold">Tag / Name</th>
                        <th className="py-3 px-3.5 text-white font-bold">Breed &amp; Gender</th>
                        <th className="py-3 px-3.5 text-white font-bold">Date of Death</th>
                        <th className="py-3 px-3.5 text-white font-bold">Cause of Mortality</th>
                        <th className="py-3 px-3.5 text-white font-bold">Age at Death</th>
                        <th className="py-3 px-3.5 text-white font-bold">Weight (kg)</th>
                        <th className="py-3 px-3.5 text-white font-bold">Attending Examiner / Vet</th>
                        <th className="py-3 px-3.5 text-white font-bold">Post-Mortem Notes</th>
                        <th className="py-3 px-3.5 text-right text-white font-bold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                      {paginatedMortalityList.map((item, idx) => {
                        return (
                          <tr key={item.id} className={`${idx % 2 === 0 ? 'bg-white dark:bg-[#131F1A]' : 'bg-[#F4FBF8] dark:bg-[#101B16]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40 transition-colors`}>
                            <td className="py-3 px-3.5 font-mono font-bold text-black dark:text-white whitespace-nowrap">
                              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 border border-white dark:border-stone-800 text-black dark:text-white text-[10px] sm:text-xs mr-1.5">
                                {item.goat_id}
                              </span>
                              {item.name && item.name !== item.goat_id && (
                                <span className="text-stone-500 font-normal font-sans text-[11px]">
                                  ({item.name})
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3.5 text-stone-600 dark:text-stone-400 whitespace-nowrap">
                              {item.breed} · {item.gender}
                            </td>
                            <td className="py-3 px-3.5 text-stone-600 dark:text-stone-400 font-mono whitespace-nowrap">
                              {item.death_date}
                            </td>
                            <td className="py-3 px-3.5">
                              <span className="inline-flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[11px] font-bold bg-rose-600 text-white shadow-2xs">
                                <span className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-white" />
                                {item.death_cause}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-stone-600 dark:text-stone-400 font-mono whitespace-nowrap">
                              {item.death_age}
                            </td>
                            <td className="py-3 px-3.5 text-stone-600 dark:text-stone-400 font-mono whitespace-nowrap">
                              {item.death_weight_kg !== undefined && item.death_weight_kg !== null
                                ? `${item.death_weight_kg} kg`
                                : '—'}
                            </td>
                            <td className="py-3 px-3.5 text-stone-700 dark:text-stone-300 whitespace-nowrap">
                              {item.death_examiner}
                            </td>
                            <td className="py-3 px-3.5 text-stone-500 dark:text-stone-400 max-w-xs truncate" title={item.death_notes}>
                              {item.death_notes}
                            </td>
                            <td className="py-3 px-3.5 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                {item.is_attended ? (
                                  <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/60 text-black dark:text-white border border-white dark:border-stone-800">
                                    Attended
                                  </span>
                                ) : (
                                  <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                    Awaiting Feedback
                                  </span>
                                )}

                                {isVet && !item.is_attended && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditMortality(item)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs"
                                    title="Attend to Veterinary Clinical Necropsy Findings"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                    <span>Attend</span>
                                  </button>
                                )}

                                {!isVet && (
                                  <button
                                    type="button"
                                    onClick={() => setViewingMortalityItem(item)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-50 dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 font-bold text-xs transition-colors cursor-pointer border border-stone-200 dark:border-stone-700 shadow-2xs"
                                    title="View Post-Mortem Necropsy Details"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>Details</span>
                                  </button>
                                )}

                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={() => handleRestoreMortalityGoat(item)}
                                    className="p-1.5 rounded-lg text-amber-600 hover:text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition-colors cursor-pointer"
                                    title="Restore Goat to Active Herd"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteMortalityRecord(item)}
                                    className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                    title="Delete Mortality Record"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* Mortality Pagination Controls */}
            {filteredMortalityList.length > 0 && (
              <Pagination
                currentPage={mortalityPage}
                totalPages={totalMortalityPages}
                totalRecords={filteredMortalityList.length}
                pageSize={mortalityPageSize}
                onPageChange={setMortalityPage}
                onPageSizeChange={setMortalityPageSize}
                pageSizeOptions={[10, 25, 50, 100, 'all']}
                itemName="mortality events"
                className="mt-4"
              />
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 2: BIOSECURITY QUARANTINE & ISOLATION BAY                        */}
      {/* ========================================================================= */}
      {activeSubTab === 'quarantine' && (
        <div className="space-y-6">
          <QuarantineMonitorWidget
            onNavigateToTasks={() => onNavigate('tasks')}
            onNavigateToHealth={() => setActiveSubTab('health_records')}
            onNavigateToRecords={() => onNavigate('records')}
            onBack={onBack}
            initialGoatTag={initialGoatTag}
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 2.5: HERD VACCINATION SCHEDULE & BOOSTER PROTOCOLS              */}
      {/* ========================================================================= */}
      {activeSubTab === 'vaccinations' && (
        <VaccinationScheduleModule
          onNavigateToTasks={() => onNavigate('tasks')}
          onNavigateToRecords={() => onNavigate('records')}
          onBack={onBack}
          initialGoatTag={initialGoatTag}
        />
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 3: CONSOLIDATED HEALTH RECORDS (ALL EVENTS & CASES)              */}
      {/* ========================================================================= */}
      {activeSubTab !== 'mortality' && activeSubTab !== 'quarantine' && activeSubTab !== 'vaccinations' && (
        <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setClinicalViewMode('active');
                  setFilterType('all');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  clinicalViewMode === 'active'
                    ? 'bg-[#0F6E56] dark:bg-emerald-600 text-white shadow-xs'
                    : 'bg-stone-50 dark:bg-[#101B16] text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <Activity className="w-4 h-4" />
                <span>Active Cases</span>
                <span
                  className={`px-1 sm:px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold ${
                    clinicalViewMode === 'active'
                      ? 'bg-white/20 text-white'
                      : 'bg-stone-200/80 dark:bg-stone-800 text-black dark:text-white'
                  }`}
                >
                  {activeCasesRecords.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setClinicalViewMode('history');
                  setFilterType('all');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  clinicalViewMode === 'history'
                    ? 'bg-[#0F6E56] dark:bg-emerald-600 text-white shadow-xs'
                    : 'bg-stone-50 dark:bg-[#101B16] text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Treatment History</span>
                <span
                  className={`px-1 sm:px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold ${
                    clinicalViewMode === 'history'
                      ? 'bg-white/20 text-white'
                      : 'bg-stone-200/80 dark:bg-stone-800 text-black dark:text-white'
                  }`}
                >
                  {historyRecords.length}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={filterType}
                onChange={e => setFilterType(e.target.value)}
                className="px-3 py-2 border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-[#0F1B16] rounded-xl text-xs font-semibold text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-stone-400 shadow-2xs cursor-pointer"
              >
                {clinicalViewMode === 'active' ? (
                  <>
                    <option value="all">All Active Cases</option>
                    <option value="Under Treatment">Under Treatment</option>
                    <option value="Under Observation">Under Observation</option>
                    <option value="Critical">Critical</option>
                    <option value="Illness">Illness / Injury</option>
                  </>
                ) : (
                  <>
                    <option value="all">All History &amp; Resolved</option>
                    <option value="Recovered">Recovered</option>
                    <option value="Healthy">Healthy</option>
                    <option value="Routine">Routine Checkup</option>
                    <option value="Deworming">Deworming</option>
                    <option value="Pregnancy Check">Pregnancy Check</option>
                  </>
                )}
              </select>

              <PeriodFilterControls
                value={healthDateFilter}
                onApply={setHealthDateFilter}
                idPrefix="health-period"
              />

              <div className="relative flex-1 sm:flex-none sm:w-60">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search tag, condition, drug..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-3 py-2 border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-[#0F1B16] rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-stone-400 shadow-2xs"
                />
              </div>
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="p-8 text-center rounded-xl bg-stone-50 dark:bg-[#0F1B16] border border-dashed border-stone-300 dark:border-stone-800 space-y-2">
              <CheckCircle2 className="w-8 h-8 text-black dark:text-white mx-auto" />
              <h4 className="text-sm font-bold text-black dark:text-white">
                {clinicalViewMode === 'active' ? 'No Active Clinical Cases' : 'No History Records Found'}
              </h4>
              <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto">
                {clinicalViewMode === 'active'
                  ? 'All treated animals have returned to healthy active condition. Only animals currently undergoing treatment or observation appear here.'
                  : 'No past health or treatment records match the selected filter.'}
              </p>
            </div>
          ) : (
            <>
              <div className="lg:hidden rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-[#131F1A] divide-y divide-stone-100 dark:divide-stone-800/80 overflow-hidden">
                {paginatedHealthRecords.map(record => {
                  const isExpanded = !!expandedHealthIds[record.id];
                  const statusLabel = record.status || 'Healthy';
                  const isHealthyStatus = statusLabel === 'Healthy' || statusLabel === 'Recovered';
                  const isCriticalStatus = statusLabel === 'Critical' || statusLabel === 'Under Treatment';
                  return (
                    <div
                      key={record.id}
                      className="px-3.5 py-2.5 bg-white dark:bg-[#131F1A]"
                    >
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-sm text-black dark:text-white font-mono">
                              {record.goat_id?.replace(/^#+/, '')}
                            </span>
                            <span
                              className={`text-[11px] font-bold ${
                                isCriticalStatus
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : isHealthyStatus
                                  ? 'text-stone-600 dark:text-stone-300'
                                  : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              · {statusLabel}
                            </span>
                            <span className="text-[11px] text-stone-400 dark:text-stone-500">
                              · {record.checkup_type || 'Routine'}
                            </span>
                          </div>
                          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                            {record.condition || 'Clinical Checkup'} · {record.treatment || (isVetExamined(record.vet_name) ? record.vet_name : 'Pending Exam')} · <span className="font-mono tabular-nums">{record.checkup_date}</span>
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenExamineModal(record)}
                            className="min-h-[34px] px-3 py-1.5 rounded-xl bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                          >
                            Examine
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleHealthExpand(record.id)}
                            aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
                            className="p-1.5 rounded-lg text-stone-500 hover:text-black dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                          >
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-2.5 pt-2.5 border-t border-dashed border-stone-200 dark:border-stone-800 space-y-2.5 text-xs">
                          <div className="grid grid-cols-2 gap-2 text-stone-600 dark:text-stone-300">
                            <div>
                              <span className="text-stone-400 text-[10px] uppercase block">Treatment</span>
                              <span className="font-medium text-black dark:text-white mt-0.5 block">
                                {record.treatment || '—'}
                              </span>
                            </div>
                            <div>
                              <span className="text-stone-400 text-[10px] uppercase block">Attending Vet</span>
                              {isVetExamined(record.vet_name) ? (
                                <span className="font-medium text-black dark:text-white mt-0.5 block">{record.vet_name}</span>
                              ) : (
                                <span className="text-amber-600 dark:text-amber-400 font-semibold mt-0.5 block">Pending Exam</span>
                              )}
                            </div>
                            <div>
                              <span className="text-stone-400 text-[10px] uppercase block">Date</span>
                              <span className="font-mono text-stone-800 dark:text-stone-200 mt-0.5 block">
                                {record.checkup_date || '—'}
                              </span>
                            </div>
                            <div>
                              <span className="text-stone-400 text-[10px] uppercase block">Checkup Type</span>
                              <span className="font-medium text-stone-800 dark:text-stone-200 mt-0.5 block">
                                {record.checkup_type || 'Routine'}
                              </span>
                            </div>
                          </div>

                          {record.notes && (
                            <div className="text-xs text-stone-600 dark:text-stone-300 bg-stone-50 dark:bg-stone-800/60 p-2.5 rounded-xl">
                              <span className="text-stone-400 text-[10px] uppercase block mb-0.5">Symptoms / Notes</span>
                              <p className="leading-relaxed">{record.notes}</p>
                            </div>
                          )}

                          {isOwner && (
                            <div className="flex items-center justify-end pt-2 border-t border-stone-100 dark:border-stone-800">
                              <button
                                type="button"
                                onClick={() => {
                                  confirmDelete({
                                    title: 'Delete Record?',
                                    itemName: `Medical Log: Goat ${record.goat_id?.replace(/^#+/, '') || 'Unknown'} (${record.treatment || record.condition || 'Clinical Treatment'})`,
                                    message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                    confirmText: 'Delete',
                                    cancelText: 'Cancel',
                                    onConfirm: async () => {
                                      try {
                                        await runWithLoading(
                                          () => deleteHealth(record.id),
                                          'Deleting health record...',
                                          'Removing medical record from herd health ledger'
                                        );
                                        showToast('Health record removed', 'info');
                                      } catch (err: any) {
                                        showToast(err?.message || 'Failed to delete health record', 'error');
                                      }
                                    },
                                  });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold cursor-pointer"
                                title="Delete entry"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="hidden lg:block overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto rounded-xl border border-white dark:border-stone-800">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white">
                    <tr className="bg-[#0F6E56] text-white font-bold">
                      <th className="py-3 px-4 text-white font-bold">Goat Tag</th>
                      <th className="py-3 px-4 text-white font-bold">Date</th>
                      <th className="py-3 px-4 text-white font-bold">Checkup Type</th>
                      <th className="py-3 px-4 text-white font-bold">Condition / Diagnosis</th>
                      <th className="py-3 px-4 text-white font-bold">Symptoms / Notes</th>
                      <th className="py-3 px-4 text-white font-bold">Treatment / Medication</th>
                      <th className="py-3 px-4 text-white font-bold">Clinical Status</th>
                      <th className="py-3 px-4 text-white font-bold">Attending Vet</th>
                      <th className="py-3 px-4 text-right text-white font-bold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-[#131F1A] divide-white dark:divide-stone-800">
                    {paginatedHealthRecords.map((record, idx) => (
                      <tr key={record.id} className={`${idx % 2 === 0 ? 'bg-white dark:bg-[#131F1A]' : 'bg-[#F4FBF8] dark:bg-[#101B16]'} hover:bg-stone-100/70 dark:hover:bg-stone-800/40 transition-colors`}>
                        <td className="py-3 px-4 font-mono font-bold text-black dark:text-white">
                          {record.goat_id?.replace(/^#+/, '')}
                        </td>
                        <td className="py-3 px-4 font-mono text-stone-600 dark:text-stone-400">
                          {record.checkup_date}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-black dark:text-white border border-white dark:border-stone-800">
                            {record.checkup_type || 'Routine'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-medium text-stone-900 dark:text-stone-100">
                          {record.condition}
                        </td>
                        <td className="py-3 px-4 text-stone-500 dark:text-stone-400 text-xs max-w-xs truncate" title={record.notes}>
                          {record.notes || '—'}
                        </td>
                        <td className="py-3 px-4 text-stone-600 dark:text-stone-300">
                          {record.treatment}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold text-white shadow-2xs ${
                            record.status === 'Healthy' || record.status === 'Recovered'
                              ? 'bg-emerald-600'
                              : record.status === 'Critical'
                              ? 'bg-rose-700'
                              : record.status === 'Under Treatment'
                              ? 'bg-rose-600'
                              : 'bg-amber-500'
                          }`}>
                            {record.status || 'Healthy'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {isVetExamined(record.vet_name) ? (
                            <span className="text-stone-700 dark:text-stone-300 font-medium">{record.vet_name}</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium text-xs">
                              <Clock className="w-3 h-3" />
                              <span>Pending Exam</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenExamineModal(record)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-50 hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 text-xs font-bold transition-colors cursor-pointer border border-stone-200 dark:border-stone-700"
                              title="Examine animal and log clinical diagnosis/treatment"
                            >
                              <Stethoscope className="w-3.5 h-3.5" />
                              <span>Examine</span>
                            </button>
                            {isOwner && (
                              <button
                                type="button"
                                onClick={() => {
                                  confirmDelete({
                                    title: 'Delete Record?',
                                    itemName: `Medical Log: Goat ${record.goat_id?.replace(/^#+/, '') || 'Unknown'} (${record.treatment || record.condition || 'Clinical Treatment'})`,
                                    message: 'Are you sure you want to delete this record? This action cannot be undone.',
                                    confirmText: 'Delete',
                                    cancelText: 'Cancel',
                                    onConfirm: async () => {
                                      try {
                                        await runWithLoading(
                                          () => deleteHealth(record.id),
                                          'Deleting health record...',
                                          'Removing medical record from herd health ledger'
                                        );
                                        showToast('Health record removed', 'info');
                                      } catch (err: any) {
                                        showToast(err?.message || 'Failed to delete health record', 'error');
                                      }
                                    },
                                  });
                                }}
                                className="p-1.5 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50"
                                title="Delete entry"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            {/* Clinical Health Records Pagination */}
            {filteredRecords.length > 0 && (
              <Pagination
                currentPage={healthPage}
                totalPages={totalHealthPages}
                totalRecords={filteredRecords.length}
                pageSize={healthPageSize}
                onPageChange={setHealthPage}
                onPageSizeChange={setHealthPageSize}
                pageSizeOptions={[10, 25, 50, 100, 'all']}
                itemName="health records"
                className="mt-4"
              />
            )}
          </>
        )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: RECORD & EDIT MORTALITY EVENT                                     */}
      {/* ========================================================================= */}
      {isMortalityModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs select-none animate-in fade-in overflow-y-auto">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl max-w-md w-full p-4 sm:p-5 shadow-2xl space-y-3 my-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2.5 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <h3 className="text-sm sm:text-base font-bold text-black dark:text-white">
                  {editingMortalityItem ? `Clinical Feedback (${mortalityGoatTag})` : 'Record Mortality Event'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsMortalityModalOpen(false);
                  setEditingMortalityItem(null);
                }}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMortality} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Deceased Goat *
                </label>
                {editingMortalityItem ? (
                  <div className="px-3 py-2 rounded-xl bg-stone-100 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 flex items-center justify-between">
                    <div>
                      <span className="font-mono font-bold text-xs text-black dark:text-white">
                        {mortalityGoatTag}
                      </span>
                      <span className="text-stone-500 text-[11px] ml-2">
                        {editingMortalityItem.breed} · {editingMortalityItem.gender}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                      Editing
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <select
                      value={goats.some(g => (g.tag_number || '').toUpperCase() === mortalityGoatTag.toUpperCase()) ? mortalityGoatTag : ''}
                      onChange={e => {
                        if (e.target.value) handleSelectMortalityGoat(e.target.value);
                      }}
                      className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-black dark:text-white font-mono text-xs"
                    >
                      <option value="">-- Select from herd --</option>
                      {goats.filter(g => !isGoatStatusExited(g.status, g.death_date) && !isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) && !isIdentifierSoldOrDead(g.id, soldOrDeadIds)).map(g => (
                        <option key={g.id} value={g.tag_number}>
                          {g.tag_number} - {g.name || g.breed}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="Confirm tag e.g. LF-099"
                      value={mortalityGoatTag}
                      onChange={e => handleSelectMortalityGoat(e.target.value.toUpperCase())}
                      className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-black dark:text-white font-mono text-xs"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Date of Death *
                  </label>
                  <input
                    type="date"
                    value={mortalityDate}
                    onChange={e => setMortalityDate(e.target.value)}
                    required
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-black dark:text-white font-mono text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Primary Cause *
                  </label>
                  <select
                    value={mortalityCause}
                    onChange={e => setMortalityCause(e.target.value)}
                    required
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-black dark:text-white text-xs"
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
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {mortalityCause === 'Other' && (
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Custom Cause *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Enter diagnosis..."
                    value={mortalityCustomCause}
                    onChange={e => setMortalityCustomCause(e.target.value)}
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-black dark:text-white text-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Age at Death
                  </label>
                  <input
                    type="text"
                    readOnly
                    placeholder="Auto from DOB"
                    value={mortalityAge}
                    className="w-full px-2.5 py-2 border border-stone-200 dark:border-stone-700 bg-stone-100 dark:bg-stone-800/80 rounded-xl text-black dark:text-stone-100 font-mono text-xs cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    placeholder="e.g. 32.5"
                    value={mortalityWeight}
                    onChange={e => setMortalityWeight(e.target.value)}
                    className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-black dark:text-white font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Attending Examiner / Vet
                </label>
                <input
                  type="text"
                  placeholder="e.g. Dr. Wekesa"
                  value={mortalityExaminer}
                  onChange={e => setMortalityExaminer(e.target.value)}
                  className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-black dark:text-white text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Post-Mortem Notes
                </label>
                <textarea
                  rows={2}
                  value={mortalityNotes}
                  onChange={e => setMortalityNotes(e.target.value)}
                  placeholder="Symptoms, lesions, or biosecurity notes..."
                  className="w-full px-2.5 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-black dark:text-white text-xs resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsMortalityModalOpen(false);
                    setEditingMortalityItem(null);
                  }}
                  className="px-3.5 py-2 rounded-xl text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 font-bold text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingMortality}
                  className={`px-4 py-2 rounded-xl text-white font-bold text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${editingMortalityItem ? 'bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-700'}`}
                >
                  {isSubmittingMortality
                    ? 'Saving...'
                    : editingMortalityItem
                    ? (isVet ? 'Save & Attend' : 'Save Details')
                    : 'Record Mortality'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isHealthLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-xs select-none overflow-y-auto">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl max-w-md sm:max-w-lg w-full p-4 sm:p-5 shadow-2xl space-y-3 my-4 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-2.5 border-b border-stone-100 dark:border-stone-800 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#0F6E56] text-white flex items-center justify-center shrink-0">
                  <Stethoscope className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-black dark:text-white leading-tight">
                    Log Health Check &amp; Treatment
                  </h3>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Procedure, deworming, or treatment
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsHealthLogModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-black dark:hover:text-white cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveHealthLog} className="space-y-2.5 text-xs overflow-y-auto pr-0.5">
              <div>
                <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                  Target *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHealthTargetScope('all_herd')}
                    className={`py-1.5 px-2.5 rounded-lg font-bold text-[11px] transition-colors cursor-pointer border ${
                      healthTargetScope === 'all_herd'
                        ? 'bg-[#0F6E56] text-white border-transparent'
                        : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    All Herd
                  </button>
                  <button
                    type="button"
                    onClick={() => setHealthTargetScope('kids')}
                    className={`py-1.5 px-2.5 rounded-lg font-bold text-[11px] transition-colors cursor-pointer border ${
                      healthTargetScope === 'kids'
                        ? 'bg-[#0F6E56] text-white border-transparent'
                        : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    Kids
                  </button>
                  <button
                    type="button"
                    onClick={() => setHealthTargetScope('group')}
                    className={`py-1.5 px-2.5 rounded-lg font-bold text-[11px] transition-colors cursor-pointer border ${
                      healthTargetScope === 'group'
                        ? 'bg-[#0F6E56] text-white border-transparent'
                        : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    Group
                  </button>
                  <button
                    type="button"
                    onClick={() => setHealthTargetScope('specific_goat')}
                    className={`py-1.5 px-2.5 rounded-lg font-bold text-[11px] transition-colors cursor-pointer border ${
                      healthTargetScope === 'specific_goat'
                        ? 'bg-[#0F6E56] text-white border-transparent'
                        : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    Specific Goat
                  </button>
                  <button
                    type="button"
                    onClick={() => setHealthTargetScope('staff_reported')}
                    className={`py-1.5 px-2.5 rounded-lg font-bold text-[11px] transition-colors cursor-pointer border ${
                      healthTargetScope === 'staff_reported'
                        ? 'bg-[#0F6E56] text-white border-transparent'
                        : 'bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    Staff Reported
                  </button>
                </div>

                {healthTargetScope !== 'all_herd' && (
                  <div className="mt-2">
                    {healthTargetScope === 'kids' && (
                      <select
                        value={healthKidTag}
                        onChange={e => setHealthKidTag(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold text-black dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-stone-400"
                      >
                        <option value="all">All Kids ({kidGoatsList.length} head)</option>
                        {kidGoatsList.map(kid => {
                          const clean = kid.kid_tag.replace(/^#+/, '');
                          const namePart = kid.name ? ` (${kid.name})` : '';
                          const weightPart = kid.weight_kg ? ` · ${kid.weight_kg}kg` : '';
                          const statusPart = kid.status ? ` · ${kid.status}` : '';
                          return (
                            <option key={kid.id} value={clean}>
                              {clean}{namePart} — {kid.breed} ({kid.gender}{weightPart}{statusPart})
                            </option>
                          );
                        })}
                      </select>
                    )}

                    {healthTargetScope === 'group' && (
                      <select
                        value={healthTargetGroup}
                        onChange={e => setHealthTargetGroup(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold text-black dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-stone-400"
                      >
                        {availableGroups.map(grp => {
                          const count = activeGoatsList.filter(g => (g.group || '').toLowerCase() === grp.toLowerCase()).length;
                          return (
                            <option key={grp} value={grp}>
                              {grp} ({count} animals)
                            </option>
                          );
                        })}
                      </select>
                    )}

                    {healthTargetScope === 'specific_goat' && (
                      <select
                        value={healthGoatTag}
                        onChange={e => setHealthGoatTag(e.target.value)}
                        required
                        className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold text-black dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-stone-400"
                      >
                        <option value="">-- Choose Goat from Herd --</option>
                        {activeGoatsList.map(g => {
                          const clean = g.tag_number.replace(/^#+/, '');
                          return (
                            <option key={g.id} value={clean}>
                              {clean} — {g.name ? `${g.name} · ` : ''}{g.breed} ({g.gender} · Group {g.group || 'A'} · {g.status || 'Active'})
                            </option>
                          );
                        })}
                      </select>
                    )}

                    {healthTargetScope === 'staff_reported' && (
                      staffReportedGoatsList.length === 0 ? (
                        <div className="p-2 bg-stone-50 dark:bg-stone-800 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-500 text-xs text-center">
                          No pending sick animals reported by staff.
                        </div>
                      ) : (
                        <select
                          value={healthStaffReportedTag}
                          onChange={e => setHealthStaffReportedTag(e.target.value)}
                          required
                          className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold text-black dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-stone-400"
                        >
                          <option value="">-- Choose Staff Reported Animal --</option>
                          {staffReportedGoatsList.map(g => {
                            const clean = g.tag_number.replace(/^#+/, '');
                            return (
                              <option key={g.id} value={clean}>
                                {clean} — {g.status || 'Reported'} (Reported: {g.death_sighting_notes || g.notes || 'Pending examination'})
                              </option>
                            );
                          })}
                        </select>
                      )
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={healthCheckupDate}
                    onChange={e => setHealthCheckupDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono text-black dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                    Treatment Type *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Deworming, Antibiotic..."
                    value={healthTreatmentType}
                    onChange={e => setHealthTreatmentType(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold text-black dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                    Condition / Purpose
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Helminthiasis, Foot rot..."
                    value={healthCondition}
                    onChange={e => setHealthCondition(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-black dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                    Attending Vet *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Vet Officer name"
                    value={healthVetName}
                    onChange={e => setHealthVetName(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div className="p-3 bg-stone-50 dark:bg-[#0F1B16] rounded-xl border border-stone-200 dark:border-stone-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-black dark:text-white text-[11px]">
                    Medicine / Drug *
                  </span>
                  <div className="flex gap-1 p-0.5 bg-stone-200/70 dark:bg-stone-800 rounded-lg text-[10px]">
                    <button
                      type="button"
                      onClick={() => setHealthMedSource('store')}
                      className={`px-2 py-0.5 rounded font-bold transition-colors cursor-pointer ${
                        healthMedSource === 'store'
                          ? 'bg-[#0F6E56] text-white'
                          : 'text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      From Store
                    </button>
                    <button
                      type="button"
                      onClick={() => setHealthMedSource('not_store')}
                      className={`px-2 py-0.5 rounded font-bold transition-colors cursor-pointer ${
                        healthMedSource === 'not_store'
                          ? 'bg-[#0F6E56] text-white'
                          : 'text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      Manual
                    </button>
                  </div>
                </div>

                {healthMedSource === 'store' ? (
                  <div className="space-y-2">
                    <div className="flex gap-1.5">
                      <select
                        value={healthMedId}
                        onChange={e => {
                          setHealthMedId(e.target.value);
                          const m = (medications || []).find(med => med.id === e.target.value);
                          if (m) setHealthMedDosePerAnimal(`2 ${m.unit || 'ml'}`);
                        }}
                        required={healthMedSource === 'store'}
                        className="flex-1 min-w-0 px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold text-black dark:text-white cursor-pointer focus:outline-none focus:ring-2 focus:ring-stone-400"
                      >
                        <option value="">-- Choose Medication --</option>
                        {(medications || []).map(m => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.quantity} {m.unit || 'units'})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setIsStoreDrawerOpen(true)}
                        className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-stone-100 dark:bg-stone-800 dark:hover:bg-stone-700 text-black dark:text-white text-[11px] font-bold border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                        title="Open Store Inventory"
                      >
                        <Store className="w-3.5 h-3.5" />
                        <span>Store</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Dose / Animal *
                        </span>
                        <input
                          type="text"
                          required
                          placeholder="e.g. 2 ml"
                          value={healthMedDosePerAnimal}
                          onChange={e => setHealthMedDosePerAnimal(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono text-black dark:text-white"
                        />
                      </div>

                      <div>
                        <span className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Route
                        </span>
                        <select
                          value={healthRoute}
                          onChange={e => setHealthRoute(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold text-black dark:text-white cursor-pointer"
                        >
                          <option value="Intramuscular (IM)">Intramuscular (IM)</option>
                          <option value="Subcutaneous (SC)">Subcutaneous (SC)</option>
                          <option value="Oral Drench">Oral Drench</option>
                          <option value="Topical / Pour-On">Topical / Pour-On</option>
                          <option value="Eye Drops">Eye Drops</option>
                          <option value="Intravenous (IV)">Intravenous (IV)</option>
                        </select>
                      </div>
                    </div>

                    {selectedHealthMedication && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 flex items-center justify-between text-[11px]">
                        <span className="text-stone-600 dark:text-stone-400">
                          Deduct:{' '}
                          <strong className="text-black dark:text-white font-mono">
                            {Number(
                              ((parseFloat((healthMedDosePerAnimal || '').match(/([0-9]+(?:\.[0-9]+)?)/)?.[1] || '1')) *
                                getTargetDetails().animalCount).toFixed(2)
                            )}{' '}
                            {selectedHealthMedication.unit || 'units'}
                          </strong>{' '}
                          ({getTargetDetails().animalCount} head)
                        </span>
                        <span className="font-semibold text-black dark:text-white font-mono">
                          {selectedHealthMedication.quantity} {selectedHealthMedication.unit} left
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="text"
                      required={healthMedSource === 'not_store'}
                      placeholder="Medicine name (e.g. Albendazole 10%)"
                      value={healthManualMedName}
                      onChange={e => setHealthManualMedName(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Dose / Animal *
                        </span>
                        <input
                          type="text"
                          required
                          placeholder="e.g. 3 ml"
                          value={healthMedDosePerAnimal}
                          onChange={e => setHealthMedDosePerAnimal(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono text-black dark:text-white"
                        />
                      </div>

                      <div>
                        <span className="block text-[11px] font-bold text-stone-700 dark:text-stone-300 mb-1">
                          Route
                        </span>
                        <select
                          value={healthRoute}
                          onChange={e => setHealthRoute(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-semibold text-black dark:text-white cursor-pointer"
                        >
                          <option value="Intramuscular (IM)">Intramuscular (IM)</option>
                          <option value="Subcutaneous (SC)">Subcutaneous (SC)</option>
                          <option value="Oral Drench">Oral Drench</option>
                          <option value="Topical / Pour-On">Topical / Pour-On</option>
                          <option value="Eye Drops">Eye Drops</option>
                          <option value="Intravenous (IV)">Intravenous (IV)</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                    Animal Status Outcome
                  </label>
                  <select
                    value={healthStatus}
                    onChange={e => setHealthStatus(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-bold text-black dark:text-white cursor-pointer"
                  >
                    <option value="Healthy">Healthy</option>
                    <option value="Under Treatment">Under Treatment</option>
                    <option value="Observation">Observation</option>
                    <option value="Critical">Critical</option>
                    <option value="Culling">Culling</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                    Clinical Notes <span className="font-normal text-stone-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Observation remarks..."
                    value={healthNotes}
                    onChange={e => setHealthNotes(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-black dark:text-white placeholder:text-stone-400"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsHealthLogModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingHealth}
                  className="px-4 py-2 rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isSubmittingHealth ? 'Submitting...' : 'Submit'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pharmacy Store Inventory Quick View Modal */}
      {isStoreDrawerOpen && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs select-none animate-in fade-in overflow-y-auto">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl space-y-4 my-6 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-white dark:border-stone-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 border border-white dark:border-stone-800 flex items-center justify-center">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-white leading-tight">
                    Farm Pharmacy &amp; Medical Store
                  </h3>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Current stock inventory of medications and formulations
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsStoreDrawerOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto pr-1 text-xs">
              {/* Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-emerald-600/70 dark:text-emerald-400/70 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search medications by name or category..."
                  value={storeSearchQuery}
                  onChange={e => setStoreSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-emerald-50/35 dark:bg-[#0F1B16] border border-stone-300 dark:border-stone-700 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>

              {/* Medication list */}
              <div className="space-y-2">
                {(medications || [])
                  .filter(m => {
                    if (!storeSearchQuery.trim()) return true;
                    const q = storeSearchQuery.toLowerCase();
                    return (
                      (m.name || '').toLowerCase().includes(q) ||
                      (m.category || '').toLowerCase().includes(q)
                    );
                  })
                  .map(med => (
                    <div
                      key={med.id}
                      className="p-3 bg-stone-50 dark:bg-stone-850 rounded-xl border border-stone-200 dark:border-stone-700 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-stone-900 dark:text-stone-100">
                            {med.name}
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300">
                            {med.category || 'Medicine'}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          In stock:{' '}
                          <strong className="text-emerald-700 dark:text-emerald-400 font-mono">
                            {med.quantity} {med.unit || 'units'}
                          </strong>
                          {med.expiry_date ? ` · Exp: ${med.expiry_date}` : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setHealthMedSource('store');
                          setHealthMedId(med.id);
                          setHealthMedDosePerAnimal(`2 ${med.unit || 'ml'}`);
                          setIsStoreDrawerOpen(false);
                          showToast(`Selected ${med.name} from store.`, 'info');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition-colors cursor-pointer shrink-0"
                      >
                        Select
                      </button>
                    </div>
                  ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-stone-100 dark:border-stone-800">
              <button
                type="button"
                onClick={() => {
                  setIsStoreDrawerOpen(false);
                  setIsHealthLogModalOpen(false);
                  onNavigate('feed_supply');
                }}
                className="text-xs text-emerald-700 dark:text-emerald-400 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
              >
                <span>Open Full Inventory Page</span>
                <ExternalLink className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() => setIsStoreDrawerOpen(false)}
                className="px-4 py-1.5 bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 text-stone-800 dark:text-stone-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {isExamineModalOpen && examiningRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-2xl max-w-md w-full p-4 sm:p-5 space-y-2.5 shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#0F6E56] text-white font-mono font-bold text-xs flex items-center justify-center shrink-0">
                  {cleanExamGoatTag}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-black dark:text-white truncate">
                    Goat {cleanExamGoatTag}{examiningGoat?.name ? ` · ${examiningGoat.name}` : ''}
                  </h3>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                    {goatGroupStr} · {goatGenderStr} · {goatWeightStr}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                  Observation
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsExamineModalOpen(false);
                    setExaminingRecord(null);
                  }}
                  className="p-1 rounded-lg text-stone-400 hover:text-black dark:hover:text-white cursor-pointer"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 rounded-xl p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                  <span className="text-[11px] font-bold text-black dark:text-amber-200 shrink-0">
                    Reported by
                  </span>
                  <input
                    type="text"
                    value={examReportedBy}
                    onChange={e => setExamReportedBy(e.target.value)}
                    placeholder="Reporter name"
                    className="w-full max-w-[150px] px-2 py-0.5 bg-white dark:bg-stone-800 border border-amber-200 dark:border-amber-700 rounded-md text-[11px] font-semibold text-black dark:text-amber-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                </div>
                <span className="text-[11px] font-mono text-stone-600 dark:text-amber-300/80 shrink-0">
                  {reportedDateStr}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {reportedSymptoms.map((sym, idx) => (
                  <span
                    key={idx}
                    className="px-1.5 sm:px-2 py-0.5 rounded-full text-[9px] sm:text-[11px] font-medium bg-amber-100/90 dark:bg-amber-900/50 text-amber-900 dark:text-amber-200"
                  >
                    {sym}
                  </span>
                ))}
              </div>
            </div>

            <form onSubmit={handleSaveExamination} className="space-y-2.5 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                  What is wrong?
                </label>
                <input
                  type="text"
                  required
                  placeholder="Physical injury"
                  value={examCondition}
                  onChange={e => setExamCondition(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-[#0F1B16] border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-black dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>

              <div className="p-2.5 bg-stone-50 dark:bg-[#0F1B16] rounded-xl border border-stone-200 dark:border-stone-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold text-black dark:text-white">
                    Medicine given
                  </label>
                  <div className="bg-stone-200/70 dark:bg-stone-800 p-0.5 rounded-lg flex gap-0.5">
                    <button
                      type="button"
                      onClick={() => setMedicationSource('store')}
                      className={`py-1 px-2 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                        medicationSource === 'store'
                          ? 'bg-[#0F6E56] text-white'
                          : 'text-stone-600 dark:text-stone-400'
                      }`}
                    >
                      Farm Store
                    </button>
                    <button
                      type="button"
                      onClick={() => setMedicationSource('external')}
                      className={`py-1 px-2 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                        medicationSource === 'external'
                          ? 'bg-[#0F6E56] text-white'
                          : 'text-stone-600 dark:text-stone-400'
                      }`}
                    >
                      Vet Provided
                    </button>
                    <button
                      type="button"
                      onClick={() => setMedicationSource('none')}
                      className={`py-1 px-2 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                        medicationSource === 'none'
                          ? 'bg-[#0F6E56] text-white'
                          : 'text-stone-600 dark:text-stone-400'
                      }`}
                    >
                      None
                    </button>
                  </div>
                </div>

                {medicationSource === 'store' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="relative">
                      <select
                        value={selectedMedId}
                        onChange={e => setSelectedMedId(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400 cursor-pointer appearance-none pr-7"
                      >
                        {(medications || []).map(m => (
                          <option key={m.id} value={m.id}>
                            {m.name} · {m.quantity} in stock
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-stone-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <input
                      type="text"
                      placeholder="Dose, e.g. 3.4 ml"
                      value={medDoseDisplay}
                      onChange={e => setMedDoseDisplay(e.target.value)}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs font-mono text-black dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400"
                    />
                  </div>
                )}

                {medicationSource === 'external' && (
                  <input
                    type="text"
                    placeholder="Medicine name & dose (e.g. Penicillin 5ml)"
                    value={examTreatment}
                    onChange={e => setExamTreatment(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-black dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                  Treatment Procedure
                </label>
                <input
                  type="text"
                  placeholder="e.g. Injected 3.4ml IM, wound cleaned"
                  value={examTreatment}
                  onChange={e => setExamTreatment(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-[#0F1B16] border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-black dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                    Goat status now
                  </label>
                  <div className="relative">
                    <select
                      value={examStatus}
                      onChange={e => setExamStatus(e.target.value as any)}
                      className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-[#0F1B16] border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-black dark:text-white focus:outline-none focus:ring-2 focus:ring-stone-400 cursor-pointer appearance-none pr-7"
                    >
                      <option value="Under Treatment">Under Treatment</option>
                      <option value="Under Observation">Under Observation</option>
                      <option value="Healthy">Healthy</option>
                      <option value="Recovered">Recovered</option>
                      <option value="Quarantine">Quarantine</option>
                      <option value="Critical">Critical</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-stone-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                    Attending Vet
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vet Wekesa"
                    value={examVetName}
                    onChange={e => setExamVetName(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-[#0F1B16] border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-black dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-black dark:text-white mb-1">
                  Notes <span className="font-normal text-stone-400">(optional)</span>
                </label>
                <input
                  type="text"
                  placeholder="Advice for staff..."
                  value={examNotes}
                  onChange={e => setExamNotes(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-stone-50 dark:bg-[#0F1B16] border border-stone-200 dark:border-stone-700 rounded-lg text-xs text-black dark:text-white placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={isSubmittingExam}
                  className="w-full py-2.5 bg-[#0F6E56] hover:bg-[#085041] text-white font-bold rounded-xl text-sm transition-colors cursor-pointer disabled:opacity-50 text-center"
                >
                  {isSubmittingExam ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Quarantine Action Modal */}
      <QuarantineActionModal
        isOpen={isQuarantineActionModalOpen}
        onClose={() => setIsQuarantineActionModalOpen(false)}
      />

      {/* WhatsApp-Style Floating Action Button for Vet Frontline: Mortality Tab */}
      {activeRole === 'Vet' && activeSubTab === 'mortality' && (
        <button
          type="button"
          id="btn-record-mortality-fab"
          onClick={handleOpenAddMortality}
          aria-label="Record Mortality"
          title="Record Mortality"
          className="fixed bottom-20 right-4 sm:bottom-8 sm:right-8 z-40 w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white flex items-center justify-center shadow-xl shadow-rose-950/30 hover:shadow-2xl transition-all duration-150 cursor-pointer"
        >
          <Plus className="w-6 h-6 sm:w-8 sm:h-8 text-white stroke-[2.75]" />
        </button>
      )}

      {/* WhatsApp-Style Floating Action Button for Vet Frontline: Health Records Tab */}
      {activeRole === 'Vet' && activeSubTab === 'health_records' && (
        <button
          type="button"
          id="btn-log-health-fab"
          onClick={handleOpenActiveActionModal}
          aria-label="Log Health Event"
          title="Log Health Event"
          className="fixed bottom-20 right-4 sm:bottom-8 sm:right-8 z-40 w-11 h-11 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-[#25D366] hover:bg-[#20ba5a] active:scale-95 text-white flex items-center justify-center shadow-xl shadow-emerald-950/30 hover:shadow-2xl transition-all duration-150 cursor-pointer"
        >
          <Plus className="w-6 h-6 sm:w-8 sm:h-8 text-white stroke-[2.75]" />
        </button>
      )}
      {/* Mortality Post-Mortem & Necropsy Details Modal (For Owner / Admin) */}
      {viewingMortalityItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 w-full max-w-lg p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">
                    Post-Mortem &amp; Necropsy Details
                  </h3>
                  <p className="text-xs text-stone-500 font-mono">
                    Goat {viewingMortalityItem.goat_id?.replace(/^#+/, '')} {viewingMortalityItem.name ? `(${viewingMortalityItem.name})` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingMortalityItem(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 dark:hover:text-stone-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {/* Status Callout */}
              <div className={`p-3 rounded-xl border flex items-center justify-between ${
                viewingMortalityItem.is_attended
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-white dark:border-stone-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
              }`}>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span className="font-bold">
                    {viewingMortalityItem.is_attended ? 'Clinically Attended & Certified' : 'Awaiting Veterinary Feedback'}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-semibold">{viewingMortalityItem.death_date}</span>
              </div>

              {/* Cause of death banner */}
              <div className="p-3 bg-stone-50 dark:bg-stone-850 rounded-xl border border-stone-200 dark:border-stone-700">
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wide">
                  Clinical Cause of Mortality
                </span>
                <p className="text-sm font-black text-rose-600 dark:text-rose-400 mt-0.5">
                  {viewingMortalityItem.death_cause}
                </p>
              </div>

              {/* 2-column info grid */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-2.5 bg-emerald-50/35 dark:bg-[#0F1B16] rounded-xl border border-white dark:border-stone-800">
                  <span className="text-[10px] text-stone-400 uppercase font-bold">Attending Examiner / Vet</span>
                  <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 mt-0.5">
                    {viewingMortalityItem.death_examiner || 'Dr. Wekesa (Veterinary Officer)'}
                  </p>
                </div>
                <div className="p-2.5 bg-emerald-50/35 dark:bg-[#0F1B16] rounded-xl border border-white dark:border-stone-800">
                  <span className="text-[10px] text-stone-400 uppercase font-bold">Breed &amp; Gender</span>
                  <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 mt-0.5">
                    {viewingMortalityItem.breed} · {viewingMortalityItem.gender}
                  </p>
                </div>
                <div className="p-2.5 bg-emerald-50/35 dark:bg-[#0F1B16] rounded-xl border border-white dark:border-stone-800">
                  <span className="text-[10px] text-stone-400 uppercase font-bold">Age at Death</span>
                  <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 mt-0.5">
                    {viewingMortalityItem.death_age || '—'}
                  </p>
                </div>
                <div className="p-2.5 bg-emerald-50/35 dark:bg-[#0F1B16] rounded-xl border border-white dark:border-stone-800">
                  <span className="text-[10px] text-stone-400 uppercase font-bold">Weight at Death</span>
                  <p className="text-xs font-semibold text-stone-800 dark:text-stone-200 mt-0.5">
                    {viewingMortalityItem.death_weight_kg ? `${viewingMortalityItem.death_weight_kg} kg` : '—'}
                  </p>
                </div>
              </div>

              {/* Staff Sighting Notes if available */}
              {(viewingMortalityItem.reported_by || viewingMortalityItem.sighting_notes) && (
                <div className="p-3 bg-amber-50/60 dark:bg-amber-950/20 rounded-xl border border-amber-200/80 dark:border-amber-900/60">
                  <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase">
                    Initial Staff Sighting Report ({viewingMortalityItem.reported_by || 'Staff'})
                  </span>
                  <p className="text-xs text-stone-700 dark:text-stone-300 mt-1">
                    {viewingMortalityItem.sighting_notes || 'Found in pen during routine monitoring.'}
                  </p>
                </div>
              )}

              {/* Clinical Necropsy Notes / Findings */}
              <div className="p-3 bg-emerald-50/35 dark:bg-[#0F1B16] rounded-xl border border-white dark:border-stone-800">
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wide">
                  Clinical Necropsy Findings &amp; Post-Mortem Notes
                </span>
                <p className="text-xs text-stone-700 dark:text-stone-300 mt-1 leading-relaxed whitespace-pre-wrap">
                  {viewingMortalityItem.death_notes || 'Full necropsy completed. Lesions and pathology consistent with official cause of death.'}
                </p>
              </div>

              {/* Financial Loss write-off if available */}
              {Number(viewingMortalityItem.financial_loss || viewingMortalityItem.purchase_price) > 0 && (
                <div className="p-2.5 bg-rose-50/50 dark:bg-rose-950/20 rounded-xl border border-rose-200 dark:border-rose-900/40 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold">
                    Livestock Asset Loss Write-Off:
                  </span>
                  <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                    ${Number(viewingMortalityItem.financial_loss || viewingMortalityItem.purchase_price).toFixed(2)}
                  </span>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-white dark:border-stone-800 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingMortalityItem(null)}
                className="px-4 py-2 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 border border-stone-200 dark:border-stone-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
