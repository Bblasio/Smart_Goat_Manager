import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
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
  Syringe
} from 'lucide-react';
import { HealthRecord, GoatRecord, AppView } from '../types';

interface HealthCareViewProps {
  onNavigate: (view: AppView) => void;
  onOpenAddModal: () => void;
  initialTab?: 'checkups' | 'vaccinations' | 'treatments' | 'mortality';
}

type HealthSubTab = 'checkups' | 'vaccinations' | 'treatments' | 'mortality';

export const HealthCareView: React.FC<HealthCareViewProps> = ({ onNavigate, onOpenAddModal, initialTab = 'checkups' }) => {
  const { health, goats, deleteHealth, updateGoat, addHealth } = useFarm();
  const { showToast } = useToast();

  const [activeSubTab, setActiveSubTab] = useState<HealthSubTab>(initialTab);

  // Sync activeSubTab if initialTab changes from parent
  useEffect(() => {
    if (initialTab) {
      setActiveSubTab(initialTab);
    }
  }, [initialTab]);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [expandedMobileIds, setExpandedMobileIds] = useState<Record<string, boolean>>({});

  // Mortality Modal State
  const [isMortalityModalOpen, setIsMortalityModalOpen] = useState(false);
  const [mortalityGoatTag, setMortalityGoatTag] = useState('');
  const [mortalityDate, setMortalityDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [mortalityCause, setMortalityCause] = useState('Pneumonia');
  const [mortalityNotes, setMortalityNotes] = useState('');
  const [isSubmittingMortality, setIsSubmittingMortality] = useState(false);

  // Quick Health Log Modal State
  const [isHealthLogModalOpen, setIsHealthLogModalOpen] = useState(false);
  const [healthGoatTag, setHealthGoatTag] = useState('');
  const [healthCheckupType, setHealthCheckupType] = useState<'Routine' | 'Pregnancy Check' | 'Vaccination' | 'Deworming' | 'Illness'>('Routine');
  const [healthCondition, setHealthCondition] = useState('');
  const [healthTreatment, setHealthTreatment] = useState('');
  const [healthStatus, setHealthStatus] = useState<'Healthy' | 'Under Treatment' | 'Critical' | 'Recovered' | 'Observation'>('Healthy');
  const [healthVetName, setHealthVetName] = useState('');
  const [healthCheckupDate, setHealthCheckupDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isSubmittingHealth, setIsSubmittingHealth] = useState(false);

  const toggleMobileExpand = (id: string) => {
    setExpandedMobileIds(prev => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Open action modal tailored to the active tab
  const handleOpenActiveActionModal = () => {
    if (activeSubTab === 'mortality') {
      setIsMortalityModalOpen(true);
    } else if (activeSubTab === 'vaccinations') {
      setHealthCheckupType('Vaccination');
      setHealthCondition('Routine Herd Vaccination');
      setHealthTreatment('CD/T booster / Enterotoxemia vaccine');
      setHealthStatus('Healthy');
      setIsHealthLogModalOpen(true);
    } else if (activeSubTab === 'treatments') {
      setHealthCheckupType('Illness');
      setHealthCondition('');
      setHealthTreatment('');
      setHealthStatus('Under Treatment');
      setIsHealthLogModalOpen(true);
    } else {
      setHealthCheckupType('Routine');
      setHealthCondition('General Physical & Vital Inspection');
      setHealthTreatment('Observation & standard nutritional protocol');
      setHealthStatus('Healthy');
      setIsHealthLogModalOpen(true);
    }
  };

  // -------------------------------------------------------------
  // MORTALITY RATE & HERD SURVIVAL CALCULATIONS (<8% ANNUAL TARGET)
  // -------------------------------------------------------------
  const totalHerdRegistered = goats.length;
  const activeGoats = goats.filter(g => g.status !== 'Dead' && g.status !== 'Sold');
  const deceasedGoats = goats.filter(g => g.status === 'Dead');

  // Annual mortality calculation: (deceased / total registered herd) * 100
  const annualMortalityRate = totalHerdRegistered > 0
    ? Number(((deceasedGoats.length / totalHerdRegistered) * 100).toFixed(1))
    : 0;

  const herdSurvivalRate = Number((100 - annualMortalityRate).toFixed(1));

  // Kid vs Adult mortality breakdown
  const kidDeceasedCount = deceasedGoats.filter(g => {
    if (!g.dob) return false;
    const birth = new Date(g.dob);
    const death = g.death_date ? new Date(g.death_date) : new Date();
    const ageDays = Math.ceil((death.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24));
    return ageDays <= 90; // Pre-weaning / kid age
  }).length;

  const adultDeceasedCount = deceasedGoats.length - kidDeceasedCount;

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

    deceasedGoats.forEach(g => {
      const cause = g.death_cause || '';
      if (cause.toLowerCase().includes('pneumonia') || cause.toLowerCase().includes('respiratory')) counts['Pneumonia']++;
      else if (cause.toLowerCase().includes('enterotoxemia') || cause.toLowerCase().includes('pulpy kidney')) counts['Enterotoxemia (Pulpy Kidney)']++;
      else if (cause.toLowerCase().includes('worm') || cause.toLowerCase().includes('parasite') || cause.toLowerCase().includes('anemia')) counts['Parasites / Anemia']++;
      else if (cause.toLowerCase().includes('dystocia') || cause.toLowerCase().includes('kidding')) counts['Dystocia (Kidding)']++;
      else if (cause.toLowerCase().includes('bloat')) counts['Bloat']++;
      else if (cause.toLowerCase().includes('trauma') || cause.toLowerCase().includes('injury') || cause.toLowerCase().includes('predator')) counts['Trauma / Injury']++;
      else counts['Unknown / Other']++;
    });

    return counts;
  }, [deceasedGoats]);

  // Health record categories matching the 4 tabs
  const routineCheckups = useMemo(() => {
    return health.filter(
      h => h.checkup_type === 'Routine' || (!h.checkup_type && h.status !== 'Under Treatment' && h.status !== 'Critical')
    );
  }, [health]);

  const vaccinations = useMemo(() => {
    return health.filter(
      h => h.checkup_type === 'Vaccination' || h.treatment.toLowerCase().includes('vaccin') || h.treatment.toLowerCase().includes('cd/t')
    );
  }, [health]);

  const clinicalTreatments = useMemo(() => {
    return health.filter(
      h => h.checkup_type === 'Illness' || h.checkup_type === 'Deworming' || h.status === 'Under Treatment' || h.status === 'Critical' || h.status === 'Observation'
    );
  }, [health]);

  // Search filtered records based on active tab
  const filteredRecords = useMemo(() => {
    return health.filter(record => {
      const matchesSearch =
        record.goat_id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        record.condition.toLowerCase().includes(searchTerm.toLowerCase()) ||
        record.treatment.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (record.vet_name && record.vet_name.toLowerCase().includes(searchTerm.toLowerCase()));

      if (!matchesSearch) return false;

      if (activeSubTab === 'checkups') {
        return record.checkup_type === 'Routine' || (!record.checkup_type && record.status !== 'Under Treatment' && record.status !== 'Critical');
      }
      if (activeSubTab === 'vaccinations') {
        return record.checkup_type === 'Vaccination' || record.treatment.toLowerCase().includes('vaccin') || record.treatment.toLowerCase().includes('cd/t');
      }
      if (activeSubTab === 'treatments') {
        return record.checkup_type === 'Illness' || record.checkup_type === 'Deworming' || record.status === 'Under Treatment' || record.status === 'Critical' || record.status === 'Observation';
      }
      return true;
    });
  }, [health, searchTerm, activeSubTab]);

  // Handle Log Mortality Submission
  const handleSaveMortality = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mortalityGoatTag.trim()) {
      showToast('Please select a goat to log mortality.', 'error');
      return;
    }

    setIsSubmittingMortality(true);
    try {
      const targetGoat = goats.find(
        g => g.tag_number.toLowerCase() === mortalityGoatTag.trim().toLowerCase()
      );

      if (targetGoat) {
        await updateGoat(targetGoat.id, {
          status: 'Dead',
          death_date: mortalityDate,
          death_cause: mortalityCause,
          death_notes: mortalityNotes,
        });
      }

      await addHealth({
        goat_id: mortalityGoatTag.trim().toUpperCase(),
        condition: `Deceased: ${mortalityCause}`,
        treatment: 'Post-mortem examination & mortality registry',
        checkup_date: mortalityDate,
        checkup_type: 'Mortality',
        status: 'Deceased',
        mortality_cause: mortalityCause,
        notes: mortalityNotes || undefined,
      });

      showToast(`Mortality record logged for Goat ${mortalityGoatTag}. Annual mortality rate updated.`, 'success');
      setIsMortalityModalOpen(false);
      setMortalityGoatTag('');
      setMortalityNotes('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to record mortality event.', 'error');
    } finally {
      setIsSubmittingMortality(false);
    }
  };

  // Handle Save Quick Health Log
  const handleSaveHealthLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!healthGoatTag.trim() || !healthCondition.trim()) {
      showToast('Please provide both the goat tag and diagnosed condition.', 'error');
      return;
    }

    setIsSubmittingHealth(true);
    try {
      await addHealth({
        goat_id: healthGoatTag.trim().toUpperCase(),
        condition: healthCondition.trim(),
        treatment: healthTreatment.trim() || 'Clinical observation & supportive care',
        checkup_date: healthCheckupDate,
        checkup_type: healthCheckupType,
        status: healthStatus,
        vet_name: healthVetName.trim() || undefined,
      });

      showToast(`Health record saved for ${healthGoatTag}.`, 'success');
      setIsHealthLogModalOpen(false);
      setHealthGoatTag('');
      setHealthCondition('');
      setHealthTreatment('');
      setHealthVetName('');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save health record.', 'error');
    } finally {
      setIsSubmittingHealth(false);
    }
  };

  // Real-time daily notifications for exact page
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const todayVaccinations = useMemo(() => {
    return health.filter(h => {
      if (h.checkup_date !== todayStr) return false;
      const isVaccine =
        h.checkup_type === 'Vaccination' ||
        h.treatment.toLowerCase().includes('vaccin') ||
        h.treatment.toLowerCase().includes('booster') ||
        h.treatment.toLowerCase().includes('toxoid') ||
        h.treatment.toLowerCase().includes('cd/t') ||
        h.treatment.toLowerCase().includes('cdt');
      return isVaccine;
    });
  }, [health, todayStr]);

  const todayTreatments = useMemo(() => {
    return health.filter(h => {
      if (h.checkup_date !== todayStr) return false;
      return h.status === 'Under Treatment' || h.checkup_type === 'Illness';
    });
  }, [health, todayStr]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Page Header with Tab-Specific Action Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-medium text-stone-900 dark:text-stone-100 tracking-tight">
            {activeSubTab === 'checkups' && 'Health Check ups'}
            {activeSubTab === 'vaccinations' && 'Vaccination Schedule'}
            {activeSubTab === 'treatments' && 'Medical Treatment'}
            {activeSubTab === 'mortality' && 'Mortality Records'}
          </h2>
          <p className="text-stone-600 dark:text-stone-400 text-xs sm:text-sm mt-1 max-w-2xl">
            {activeSubTab === 'checkups' && 'Routine health checkups, vital signs inspection, and clinical wellness monitoring.'}
            {activeSubTab === 'vaccinations' && 'Vaccination schedules, CD/T boosters, and preventive immunization protocols.'}
            {activeSubTab === 'treatments' && 'Clinical medical treatments, prescriptions, wound dressings, and parasite control.'}
            {activeSubTab === 'mortality' && 'Herd mortality tracking against the <8.0% annual benchmark and cause-of-death audits.'}
          </p>
        </div>

        {/* Tab-Specific Action Button */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {activeSubTab === 'mortality' ? (
            <button
              type="button"
              id="btn-log-mortality-event"
              onClick={() => setIsMortalityModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-medium text-xs sm:text-sm rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4 text-white" />
              <span>Record Mortality</span>
            </button>
          ) : activeSubTab === 'vaccinations' ? (
            <button
              type="button"
              id="btn-log-vaccination-event"
              onClick={handleOpenActiveActionModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F6E56] hover:bg-[#085041] text-white font-medium text-xs sm:text-sm rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-white" />
              <span>Schedule Vaccination</span>
            </button>
          ) : activeSubTab === 'treatments' ? (
            <button
              type="button"
              id="btn-log-treatment-event"
              onClick={handleOpenActiveActionModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F6E56] hover:bg-[#085041] text-white font-medium text-xs sm:text-sm rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-white" />
              <span>Log Medical Treatment</span>
            </button>
          ) : (
            <button
              type="button"
              id="btn-log-checkup-event"
              onClick={handleOpenActiveActionModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0F6E56] hover:bg-[#085041] text-white font-medium text-xs sm:text-sm rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-white" />
              <span>Log Health Checkup</span>
            </button>
          )}
        </div>
      </div>

      {/* In-Page Sub-Tab Switcher with Notification Indicator Badges */}
      <div className="flex items-center gap-2 border-b border-stone-200 dark:border-stone-800 pb-3 overflow-x-auto scrollbar-none">
        <button
          type="button"
          id="btn-health-tab-checkups"
          onClick={() => setActiveSubTab('checkups')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
            activeSubTab === 'checkups'
              ? 'bg-[#0F6E56] text-white shadow-xs'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750'
          }`}
        >
          <span>Health Check ups</span>
        </button>

        <button
          type="button"
          id="btn-health-tab-vaccinations"
          onClick={() => setActiveSubTab('vaccinations')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
            activeSubTab === 'vaccinations'
              ? 'bg-[#0F6E56] text-white shadow-xs'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750'
          }`}
        >
          <span>Vaccination Schedule</span>
          {todayVaccinations.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500 text-white shadow-xs animate-pulse">
              {todayVaccinations.length} Due Today
            </span>
          )}
        </button>

        <button
          type="button"
          id="btn-health-tab-treatments"
          onClick={() => setActiveSubTab('treatments')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
            activeSubTab === 'treatments'
              ? 'bg-[#0F6E56] text-white shadow-xs'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750'
          }`}
        >
          <span>Medical Treatment</span>
          {todayTreatments.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white shadow-xs">
              {todayTreatments.length} Due
            </span>
          )}
        </button>

        <button
          type="button"
          id="btn-health-tab-mortality"
          onClick={() => setActiveSubTab('mortality')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
            activeSubTab === 'mortality'
              ? 'bg-[#0F6E56] text-white shadow-xs'
              : 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750'
          }`}
        >
          <span>Mortality Records</span>
        </button>
      </div>

      {/* Exact Page Notification Alert: Vaccines Due Today */}
      {todayVaccinations.length > 0 && activeSubTab !== 'vaccinations' && (
        <div className="p-4 sm:p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-300 dark:border-rose-700 flex items-center justify-center shrink-0">
              <Syringe className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-bold text-rose-950 dark:text-rose-200">
                  {todayVaccinations.length} Vaccination{todayVaccinations.length > 1 ? 's' : ''} Scheduled for Today
                </h4>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-200 text-rose-900 dark:bg-rose-900 dark:text-rose-100">
                  Due Today
                </span>
              </div>
              <p className="text-xs text-rose-800 dark:text-rose-300 mt-1">
                {todayVaccinations.map(v => `${v.goat_id}: ${v.treatment}`).join(' | ')}.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSubTab('vaccinations')}
            className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <span>View Vaccination Schedule</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Exact Page Notification Alert: Treatments Due Today */}
      {todayTreatments.length > 0 && activeSubTab !== 'treatments' && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-700 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                  {todayTreatments.length} Medical Follow-Up{todayTreatments.length > 1 ? 's' : ''} Scheduled Today
                </h4>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100">
                  Follow Up
                </span>
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-1">
                {todayTreatments.map(t => `${t.goat_id}: ${t.condition}`).join(' | ')}.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSubTab('treatments')}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-xl shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5"
          >
            <span>View Treatments</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 1: MORTALITY REGISTRY & PREVENTATIVE MANAGEMENT                 */}
      {/* ========================================================================= */}
      {activeSubTab === 'mortality' && (
        <div className="space-y-6">
          {/* HERO SECTION: ANNUAL MORTALITY RATE & <8% BENCHMARK GAUGE                  */}
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 sm:p-7 shadow-xs space-y-6">
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-stone-100 dark:border-stone-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold">
                <HeartPulse className="w-4 h-4" />
              </div>
              <h3 className="text-lg font-bold text-stone-900 dark:text-white">
                Annual Herd Mortality Rate &amp; Survival Target
              </h3>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Commercial goat industry benchmark target: Maintain annual mortality <strong>below 8.0%</strong> to ensure profitability and high welfare.
            </p>
          </div>

          {/* Benchmark Status Indicator Badge */}
          <div className="shrink-0">
            {isExcellent ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 shadow-2xs">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>EXCELLENT ({annualMortalityRate}% — Well below 8.0% annual target)</span>
              </div>
            ) : isMeetingTarget ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-teal-50 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 border border-teal-300 dark:border-teal-700 shadow-2xs">
                <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>ON TARGET ({annualMortalityRate}% — Meeting &lt; 8.0% annual target)</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-rose-50 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-700 shadow-2xs animate-pulse">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>ALERT ({annualMortalityRate}% — Exceeding 8.0% annual target)</span>
              </div>
            )}
          </div>
        </div>

        {/* Visual Benchmark Gauge / Progress Meter */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-stone-600 dark:text-stone-300">
            <span>Current Annual Rate: <strong className="text-stone-900 dark:text-white font-mono text-sm">{annualMortalityRate}%</strong></span>
            <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold">
              <span>Target Benchmark:</span>
              <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/80 font-mono text-xs">&lt; 8.0% Annually</span>
            </span>
          </div>

          {/* Dual Zone Bar: 0% to 15% scale with threshold marker at 8% */}
          <div className="relative w-full h-4 bg-stone-100 dark:bg-stone-800 rounded-full overflow-hidden border border-stone-200 dark:border-stone-700 p-0.5">
            {/* Safe Zone (0% to 8% = ~53.3% of 15% scale) */}
            <div className="absolute top-0 bottom-0 left-0 w-[53.3%] bg-emerald-500/10 pointer-events-none" />
            
            {/* Threshold Line at 8.0% */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-rose-500 z-10 shadow-xs"
              style={{ left: `${(8 / 15) * 100}%` }}
              title="8.0% Maximum Benchmark Threshold"
            />

            {/* Current Rate Progress Fill */}
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                annualMortalityRate <= 5
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                  : annualMortalityRate <= 8
                  ? 'bg-gradient-to-r from-teal-400 to-amber-500'
                  : 'bg-gradient-to-r from-amber-500 to-rose-600'
              }`}
              style={{ width: `${Math.min(100, (annualMortalityRate / 15) * 100)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-stone-400 pt-0.5 font-mono">
            <span>0% Optimal</span>
            <span className="text-rose-600 dark:text-rose-400 font-bold">▲ 8.0% Benchmark Threshold</span>
            <span>15%+ Critical</span>
          </div>
        </div>

        {/* 4 Metric Breakdown Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 pt-2">
          {/* Metric 1: Annual Mortality Rate */}
          <div className={`p-4 rounded-xl border ${
            annualMortalityRate <= 8.0
              ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
              : 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/60'
          }`}>
            <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wide">
              Annual Mortality
            </span>
            <div className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white mt-1 font-serif">
              {annualMortalityRate}%
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              {deceasedGoats.length} of {totalHerdRegistered} total head
            </p>
          </div>

          {/* Metric 2: Herd Survival Rate */}
          <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800">
            <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wide">
              Herd Survival Rate
            </span>
            <div className="text-2xl sm:text-3xl font-black text-emerald-700 dark:text-emerald-400 mt-1 font-serif">
              {herdSurvivalRate}%
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              {activeGoats.length} thriving livestock
            </p>
          </div>

          {/* Metric 3: Adult Mortality */}
          <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800">
            <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wide">
              Adult Mortality
            </span>
            <div className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white mt-1 font-serif">
              {adultDeceasedCount} <span className="text-xs font-sans font-semibold text-stone-500">head</span>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              Mature does &amp; bucks
            </p>
          </div>

          {/* Metric 4: Kid Pre-Weaning Mortality */}
          <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-800">
            <span className="text-[11px] font-bold text-stone-500 dark:text-stone-400 uppercase tracking-wide">
              Kid Pre-Weaning Loss
            </span>
            <div className="text-2xl sm:text-3xl font-black text-amber-900 dark:text-amber-400 mt-1 font-serif">
              {kidDeceasedCount} <span className="text-xs font-sans font-semibold text-stone-500">kids</span>
            </div>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              Under 90 days of age
            </p>
          </div>
        </div>

        {/* Primary Causes Breakdown Chips */}
        <div className="pt-2">
          <span className="text-xs font-bold text-stone-700 dark:text-stone-300 block mb-2">
            Mortality Cause Distribution (Lula Farm):
          </span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(causeBreakdown).map(([cause, count]) => (
              <div
                key={cause}
                className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 ${
                  count > 0
                    ? 'bg-rose-50/60 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-stone-900 dark:text-stone-200 font-semibold'
                    : 'bg-stone-50 dark:bg-stone-850 border-stone-200 dark:border-stone-800 text-stone-400'
                }`}
              >
                <span>{cause}</span>
                <span className={`px-1.5 py-0.2 rounded-full font-mono text-[11px] font-bold ${
                  count > 0 ? 'bg-rose-600 text-white' : 'bg-stone-200 dark:bg-stone-750 text-stone-600'
                }`}>
                  {count}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                  <span>Mortality Registry &amp; Cause of Death Logs</span>
                </h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Documented deceased livestock to identify root causes and maintain the annual loss under 8.0%.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsMortalityModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Log Mortality Event</span>
              </button>
            </div>

            {deceasedGoats.length === 0 ? (
              <div className="p-8 text-center rounded-xl bg-stone-50 dark:bg-stone-850 border border-dashed border-stone-300 dark:border-stone-700 space-y-2">
                <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto" />
                <h4 className="text-sm font-bold text-stone-800 dark:text-stone-200">Zero Mortalities Recorded</h4>
                <p className="text-xs text-stone-500 max-w-md mx-auto">
                  No deaths have been recorded in Lula Farm. The current mortality rate is <strong>0.0%</strong>, well below the 8.0% annual maximum.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-stone-100/80 dark:bg-stone-800/90 text-stone-700 dark:text-stone-300 font-bold border-b border-stone-200 dark:border-stone-700">
                      <th className="py-3 px-4">Tag / Identification</th>
                      <th className="py-3 px-4">Breed &amp; Gender</th>
                      <th className="py-3 px-4">Date of Death</th>
                      <th className="py-3 px-4">Cause of Mortality</th>
                      <th className="py-3 px-4">Age at Death</th>
                      <th className="py-3 px-4">Post-Mortem Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                    {deceasedGoats.map(goat => {
                      const ageText = goat.dob
                        ? `${Math.floor((new Date(goat.death_date || new Date()).getTime() - new Date(goat.dob).getTime()) / (1000 * 60 * 60 * 24 * 30))} months`
                        : 'Unknown';

                      return (
                        <tr key={goat.id} className="hover:bg-stone-50 dark:hover:bg-stone-850/50">
                          <td className="py-3 px-4 font-mono font-bold text-stone-900 dark:text-stone-100">
                            {goat.tag_number} {goat.name ? `(${goat.name})` : ''}
                          </td>
                          <td className="py-3 px-4 text-stone-600 dark:text-stone-400">
                            {goat.breed} · {goat.gender}
                          </td>
                          <td className="py-3 px-4 text-stone-600 dark:text-stone-400 font-mono">
                            {goat.death_date || 'Not recorded'}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                              {goat.death_cause || 'Unknown'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-stone-600 dark:text-stone-400 font-mono">
                            {ageText}
                          </td>
                          <td className="py-3 px-4 text-stone-500 max-w-xs truncate">
                            {goat.death_notes || '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Protocols to Maintain < 8% Annual Mortality Rate */}
          <div className="bg-gradient-to-br from-emerald-50 to-teal-50/50 dark:from-emerald-950/20 dark:to-stone-900 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-6 shadow-xs space-y-4">
            <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Veterinary Protocols to Keep Mortality Below 8.0% Annually</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-white/80 dark:bg-stone-850/80 p-4 rounded-xl border border-emerald-100 dark:border-stone-800 space-y-1.5">
                <span className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  1. Pre-Kidding CD/T Vaccine
                </span>
                <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
                  Administer CD/T booster to pregnant does 3–4 weeks prior to kidding. This passes high titers of colostral antibodies to newborns, preventing Enterotoxemia (pulpy kidney) and Tetanus.
                </p>
              </div>

              <div className="bg-white/80 dark:bg-stone-850/80 p-4 rounded-xl border border-emerald-100 dark:border-stone-800 space-y-1.5">
                <span className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  2. Colostrum Within 2 Hours
                </span>
                <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
                  Ensure all newborn kids receive 10% of their body weight in high-grade colostrum within the first 12 hours (minimum 50ml per kg in first 2 hours) to avoid neonatal hypoglycemia and septicemia.
                </p>
              </div>

              <div className="bg-white/80 dark:bg-stone-850/80 p-4 rounded-xl border border-emerald-100 dark:border-stone-800 space-y-1.5">
                <span className="font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  3. FAMACHA© &amp; Dry Pens
                </span>
                <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
                  Conduct bi-weekly FAMACHA eye scoring for Haemonchus contortus (barber pole worm). Maintain deep, dry straw bedding with optimal ventilation to prevent Pasteurella respiratory pneumonia.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 2: CLINICAL TREATMENTS & MEDICAL LOGS                           */}
      {/* ========================================================================= */}
      {activeSubTab !== 'mortality' && (
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100">
                {activeSubTab === 'checkups' && 'Routine Health Checkups & Inspection Logs'}
                {activeSubTab === 'vaccinations' && 'Vaccination Records & Booster Schedules'}
                {activeSubTab === 'treatments' && 'Clinical Diagnoses & Treatment Logs'}
              </h3>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400">
                Showing {filteredRecords.length} records in this health category
              </p>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search tag, condition, drug..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-3 py-2 border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-850 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
              />
            </div>
          </div>

          {filteredRecords.length === 0 ? (
            <div className="p-8 text-center rounded-xl bg-stone-50 dark:bg-stone-850 border border-dashed border-stone-300 dark:border-stone-700 space-y-2">
              <Stethoscope className="w-8 h-8 text-stone-400 mx-auto" />
              <h4 className="text-sm font-bold text-stone-700 dark:text-stone-300">No records found</h4>
              <p className="text-xs sm:text-sm text-stone-500">
                Click the action button above to record an entry in this section.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-stone-100/80 dark:bg-stone-800/90 text-stone-700 dark:text-stone-300 font-bold border-b border-stone-200 dark:border-stone-700">
                    <th className="py-3 px-4">Goat Tag</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Checkup Type</th>
                    <th className="py-3 px-4">Condition / Diagnosis</th>
                    <th className="py-3 px-4">Treatment / Medication</th>
                    <th className="py-3 px-4">Clinical Status</th>
                    <th className="py-3 px-4">Attending Vet</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 dark:divide-stone-800">
                  {filteredRecords.map(record => (
                    <tr key={record.id} className="hover:bg-stone-50 dark:hover:bg-stone-850/50">
                      <td className="py-3 px-4 font-mono font-bold text-emerald-800 dark:text-emerald-400">
                        {record.goat_id}
                      </td>
                      <td className="py-3 px-4 font-mono text-stone-600 dark:text-stone-400">
                        {record.checkup_date}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                          {record.checkup_type || 'Routine'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-stone-900 dark:text-stone-100">
                        {record.condition}
                      </td>
                      <td className="py-3 px-4 text-stone-600 dark:text-stone-300">
                        {record.treatment}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          record.status === 'Healthy' || record.status === 'Recovered'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : record.status === 'Critical'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}>
                          {record.status || 'Healthy'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-stone-500">
                        {record.vet_name || 'Farm Staff'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => deleteHealth(record.id)}
                          className="p-1 text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
                          title="Delete entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: RECORD MORTALITY EVENT                                           */}
      {/* ========================================================================= */}
      {isMortalityModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-in fade-in">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h3 className="text-base font-bold text-stone-900 dark:text-white">Record Mortality Event</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsMortalityModalOpen(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMortality} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Select Deceased Goat *
                </label>
                <select
                  value={mortalityGoatTag}
                  onChange={e => setMortalityGoatTag(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500 font-mono"
                >
                  <option value="">-- Choose active goat from herd --</option>
                  {goats.filter(g => g.status !== 'Dead').map(g => (
                    <option key={g.id} value={g.tag_number}>
                      {g.tag_number} - {g.name || g.breed} ({g.gender})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Date of Death *
                  </label>
                  <input
                    type="date"
                    value={mortalityDate}
                    onChange={e => setMortalityDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Cause of Death *
                  </label>
                  <select
                    value={mortalityCause}
                    onChange={e => setMortalityCause(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="Pneumonia">Pneumonia (Respiratory)</option>
                    <option value="Enterotoxemia (Pulpy Kidney)">Enterotoxemia (Pulpy Kidney)</option>
                    <option value="Parasites / Worms">Parasites / Barber Pole / Anemia</option>
                    <option value="Dystocia (Kidding Complication)">Dystocia / Kidding</option>
                    <option value="Bloat">Bloat / Acidosis</option>
                    <option value="Trauma / Injury">Trauma / Predator / Injury</option>
                    <option value="Neonatal Starvation">Neonatal Starvation / Weak Kid</option>
                    <option value="Unknown">Unknown / Pending Autopsy</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Post-Mortem &amp; Autopsy Observations
                </label>
                <textarea
                  rows={3}
                  value={mortalityNotes}
                  onChange={e => setMortalityNotes(e.target.value)}
                  placeholder="Record symptoms prior to death, lesions, treatments attempted, or biosecurity steps taken..."
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white focus:ring-2 focus:ring-rose-500 text-xs"
                />
              </div>

              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-[11px] text-rose-800 dark:text-rose-300">
                Saving will mark this goat as <strong>Dead</strong> in the herd registry and automatically recalculate your <strong>Annual Mortality Rate</strong> against the 8.0% benchmark.
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsMortalityModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-stone-600 hover:bg-stone-100 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingMortality}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {isSubmittingMortality ? 'Recording...' : 'Record Mortality'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: LOG CLINICAL HEALTH EVENT                                        */}
      {/* ========================================================================= */}
      {isHealthLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs select-none animate-in fade-in">
          <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-stone-800">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-stone-900 dark:text-white">Log Health &amp; Clinical Event</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsHealthLogModalOpen(false)}
                className="p-1 rounded-lg text-stone-400 hover:text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveHealthLog} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Select Goat Tag *
                  </label>
                  <select
                    value={healthGoatTag}
                    onChange={e => setHealthGoatTag(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white font-mono"
                  >
                    <option value="">-- Choose Goat --</option>
                    {goats.filter(g => g.status !== 'Dead').map(g => (
                      <option key={g.id} value={g.tag_number}>
                        {g.tag_number} ({g.breed} · {g.gender})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Checkup Type
                  </label>
                  <select
                    value={healthCheckupType}
                    onChange={e => setHealthCheckupType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                  >
                    <option value="Routine">Routine Checkup</option>
                    <option value="Vaccination">Vaccination</option>
                    <option value="Deworming">Deworming (FAMACHA)</option>
                    <option value="Illness">Illness / Treatment</option>
                    <option value="Pregnancy Check">Pregnancy Ultrasound</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Condition / Diagnosis / Vaccine Name *
                </label>
                <input
                  type="text"
                  placeholder="e.g. CD/T Toxoid Booster, Mastitis, Hoof Rot, Anemia FAMACHA 4..."
                  value={healthCondition}
                  onChange={e => setHealthCondition(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                  Treatment / Drug &amp; Dosage Administered
                </label>
                <input
                  type="text"
                  placeholder="e.g. 2ml Subcutaneous, Oxytetracycline 5ml, Albendazole oral..."
                  value={healthTreatment}
                  onChange={e => setHealthTreatment(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    value={healthCheckupDate}
                    onChange={e => setHealthCheckupDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Status
                  </label>
                  <select
                    value={healthStatus}
                    onChange={e => setHealthStatus(e.target.value as any)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                  >
                    <option value="Healthy">Healthy</option>
                    <option value="Under Treatment">Under Treatment</option>
                    <option value="Observation">Observation</option>
                    <option value="Recovered">Recovered</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 mb-1">
                    Attending Vet / Officer
                  </label>
                  <input
                    type="text"
                    placeholder="Dr. Smith"
                    value={healthVetName}
                    onChange={e => setHealthVetName(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-850 rounded-xl text-stone-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsHealthLogModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-stone-600 hover:bg-stone-100 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingHealth}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs transition-colors cursor-pointer"
                >
                  {isSubmittingHealth ? 'Saving...' : 'Save Health Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
