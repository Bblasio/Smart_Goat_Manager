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
  Info,
  Tag,
  Clock,
  Trash2,
  Check,
} from 'lucide-react';
import { useFarm } from '../../context/FarmContext';
import { useToast } from '../../context/ToastContext';
import { useActionLoading } from '../../context/ActionLoadingContext';
import { VaccinationEvent } from '../../types';

interface VaccinationScheduleModuleProps {
  onNavigateToTasks?: () => void;
  onNavigateToRecords?: () => void;
}

const STORAGE_KEY = 'sgm_vaccination_events_v2';

export const VaccinationScheduleModule: React.FC<VaccinationScheduleModuleProps> = () => {
  const { goats, health, addHealth, user } = useFarm();
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();

  // Load persistent vaccination events with ZERO pre-populated mock data
  const [events, setEvents] = useState<VaccinationEvent[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: VaccinationEvent[] = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          // Strictly filter out any old demo/mock records
          return parsed.filter(e => !e.id.startsWith('vac-evt-00'));
        }
      }
    } catch {}
    return [];
  });

  // Also bridge any real vaccinations from health records if not already represented
  useEffect(() => {
    const realHealthVaccines = health.filter(
      h => h.checkup_type === 'Vaccination' || (h.treatment && h.treatment.toLowerCase().includes('vaccin'))
    );

    if (realHealthVaccines.length > 0) {
      setEvents(prev => {
        const existingIds = new Set(prev.map(e => e.id));
        const newBridged: VaccinationEvent[] = [];

        for (const h of realHealthVaccines) {
          const bridgedId = `vac-health-${h.id}`;
          if (!existingIds.has(bridgedId)) {
            newBridged.push({
              id: bridgedId,
              date: h.checkup_date,
              vaccine_name: h.treatment || 'Vaccination Protocol',
              protocol: h.condition || 'Routine Immunization',
              scope: 'individual',
              target_label: 'Individual',
              animal_count: 1,
              goat_ids: [h.goat_id],
              status: 'Completed',
              notes: h.notes,
              administrator: h.vet_name || 'Veterinarian',
              administration_date: h.checkup_date,
              created_at: new Date().toISOString(),
              individual_statuses: { [h.goat_id]: 'Administered' },
            });
          }
        }

        if (newBridged.length > 0) {
          return [...newBridged, ...prev];
        }
        return prev;
      });
    }
  }, [health]);

  // Save to localStorage whenever events change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
    } catch {}
  }, [events]);

  // Filtering & Pagination State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Scheduled' | 'Completed' | 'Overdue'>('All');
  const [pageSize, setPageSize] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [scopeFilter, setScopeFilter] = useState<string>('all');

  // Modal States
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [selectedEventForView, setSelectedEventForView] = useState<VaccinationEvent | null>(null);

  // Form State (matching the 5 steps in the layout)
  const [formVaccine, setFormVaccine] = useState('CD/T Booster');
  const [formCustomVaccine, setFormCustomVaccine] = useState('');
  const [formScope, setFormScope] = useState<'all' | 'breeding_does' | 'kids' | 'bucks' | 'group' | 'individual'>('all');
  const [formScheduledDate, setFormScheduledDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [formNotes, setFormNotes] = useState('');
  const [formManufacturer, setFormManufacturer] = useState('Boehringer Ingelheim');
  const [formBatchNumber, setFormBatchNumber] = useState('');
  const [formExpiryDate, setFormExpiryDate] = useState('');
  const [formDose, setFormDose] = useState('2 ml SQ');
  const [formRoute, setFormRoute] = useState('Subcutaneous (SQ)');
  const [formAdministrator, setFormAdministrator] = useState(user?.owner_name ? `${user.owner_name} (Admin)` : 'Farm Veterinarian');
  const [formAdministrationDate, setFormAdministrationDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [formSelectedGoats, setFormSelectedGoats] = useState<string[]>([]);
  const [formTargetGroup, setFormTargetGroup] = useState('');

  // Real herd counts (strictly from real goats in database, zero fake numbers)
  const totalHerdCount = goats.length;

  // Real flagged goats (sick, in quarantine, or under active clinical treatment)
  const flaggedGoats = useMemo(() => {
    return goats.filter(g =>
      g.status === 'Quarantine' ||
      health.some(
        h =>
          (h.goat_id.toUpperCase() === g.tag_number.toUpperCase() || h.goat_id.toUpperCase() === g.id.toUpperCase()) &&
          (h.status === 'Under Treatment' || h.status === 'Critical')
      )
    );
  }, [goats, health]);

  const flaggedCount = flaggedGoats.length;

  // Real eligible count dynamically calculated based on selected scope
  const eligibleCount = useMemo(() => {
    if (formScope === 'breeding_does') {
      const does = goats.filter(g => g.gender === 'Female' && g.status !== 'Quarantine');
      return does.length;
    }
    if (formScope === 'kids') {
      const kids = goats.filter(
        g => g.group === 'Kids' || g.group === 'Nursery' || (g.dob && Date.now() - new Date(g.dob).getTime() < 180 * 86400000)
      );
      return kids.length;
    }
    if (formScope === 'bucks') {
      const bucks = goats.filter(g => g.gender === 'Male' && g.status !== 'Quarantine');
      return bucks.length;
    }
    if (formScope === 'individual') {
      return formSelectedGoats.length;
    }
    return Math.max(0, totalHerdCount - flaggedCount);
  }, [formScope, goats, totalHerdCount, flaggedCount, formSelectedGoats]);

  // Real Metric 1: Upcoming (Scheduled and date >= today)
  const upcomingCount = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return events.filter(e => e.status === 'Scheduled' && e.date >= today).length;
  }, [events]);

  // Real Metric 2: Due Today
  const dueTodayCount = useMemo(() => {
    const today = new Date().toISOString().split('T')[0];
    return events.filter(e => e.date === today && e.status !== 'Completed').length;
  }, [events]);

  // Real Metric 3: Completed This Month
  const completedThisMonthCount = useMemo(() => {
    const now = new Date();
    const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const compEvents = events.filter(
      e => e.status === 'Completed' && (e.administration_date?.startsWith(currentYearMonth) || e.date.startsWith(currentYearMonth))
    );
    return compEvents.reduce((acc, ev) => acc + (ev.animal_count || 1), 0);
  }, [events]);

  // Filtered list of events for the table
  const filteredEvents = useMemo(() => {
    return events.filter(evt => {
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
  }, [events, statusFilter, scopeFilter, searchQuery]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredEvents.length);
  const paginatedEvents = filteredEvents.slice(startIndex, endIndex);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, scopeFilter, pageSize]);

  // Open "Schedule Vaccination" form
  const handleOpenScheduleModal = (mode: 'default' | 'mass_herd' = 'default') => {
    const today = new Date().toISOString().split('T')[0];
    if (mode === 'mass_herd') {
      setFormVaccine('PPR Vaccine');
      setFormScope('all');
      setFormScheduledDate(today);
      setFormAdministrationDate(today);
      setFormNotes('');
    } else {
      setFormVaccine('CD/T Booster');
      setFormScope('all');
      setFormScheduledDate(today);
      setFormAdministrationDate(today);
      setFormNotes('');
    }
    setFormBatchNumber('');
    setFormExpiryDate(new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0]);
    setFormSelectedGoats([]);
    setFormTargetGroup('');
    setIsScheduleModalOpen(true);
  };

  // Submit and save vaccination event
  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalVaccine = formVaccine === 'Custom' ? formCustomVaccine.trim() : formVaccine;
    if (!finalVaccine) {
      showToast('Please specify a vaccine or protocol name.', 'error');
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const isPastOrToday = formAdministrationDate <= today;
    const initialStatus = isPastOrToday ? 'Completed' : 'Scheduled';

    let targetLabel = 'Herd';
    if (formScope === 'group') targetLabel = formTargetGroup ? `Group (${formTargetGroup})` : 'Herd (Group)';
    else if (formScope === 'individual') targetLabel = 'Individual';
    else if (formScope === 'breeding_does') targetLabel = 'Breeding Does';
    else if (formScope === 'kids') targetLabel = 'Kids & Weaners';
    else if (formScope === 'bucks') targetLabel = 'Bucks & Sires';

    const newId = `vac-evt-${Date.now()}`;
    const newEvent: VaccinationEvent = {
      id: newId,
      date: formScheduledDate,
      vaccine_name: finalVaccine,
      protocol: `${finalVaccine} Immunization Protocol`,
      scope: formScope,
      target_label: targetLabel,
      target_group: formTargetGroup || undefined,
      animal_count: eligibleCount,
      goat_ids: formSelectedGoats,
      status: initialStatus,
      notes: formNotes.trim() || undefined,
      manufacturer: formManufacturer,
      batch_number: formBatchNumber.trim() || undefined,
      expiry_date: formExpiryDate || undefined,
      dose: formDose,
      route: formRoute,
      administrator: formAdministrator,
      administration_date: formAdministrationDate,
      created_at: new Date().toISOString(),
      individual_statuses: {},
    };

    try {
      await runWithLoading(
        async () => {
          // Pre-populate individual goat status
          const indStatuses: Record<string, 'Administered' | 'Pending' | 'Flagged'> = {};
          const targetedGoats = goats.slice(0, Math.min(goats.length, eligibleCount));

          targetedGoats.forEach(g => {
            indStatuses[g.tag_number] = isPastOrToday ? 'Administered' : 'Pending';
          });
          newEvent.individual_statuses = indStatuses;

          // Also generate health records in FarmContext for linked history
          if (isPastOrToday && targetedGoats.length > 0) {
            for (const goat of targetedGoats) {
              await addHealth({
                goat_id: goat.tag_number,
                checkup_type: 'Vaccination',
                condition: 'Routine Herd Immunization',
                treatment: `${finalVaccine} (${formDose}, ${formRoute})${newEvent.batch_number ? ` - Batch: ${newEvent.batch_number}` : ''}`,
                checkup_date: formAdministrationDate,
                status: 'Healthy',
                vet_name: formAdministrator,
                notes: formNotes || `Vaccination event ${finalVaccine}`,
              }).catch(() => {});
            }
          }

          setEvents(prev => [newEvent, ...prev]);
        },
        `Saving vaccination event "${finalVaccine}"...`,
        'Enrolling animals and generating immunization ledger'
      );

      showToast(`Vaccination event "${finalVaccine}" saved successfully!`, 'success');
      setIsScheduleModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save vaccination event.', 'error');
    }
  };

  // Toggle single goat administration in view modal
  const handleToggleIndividualStatus = (goatTag: string) => {
    if (!selectedEventForView) return;
    const current = selectedEventForView.individual_statuses?.[goatTag] || 'Pending';
    const nextStatus = current === 'Administered' ? 'Pending' : 'Administered';

    const updatedEvent: VaccinationEvent = {
      ...selectedEventForView,
      individual_statuses: {
        ...(selectedEventForView.individual_statuses || {}),
        [goatTag]: nextStatus,
      },
    };

    setSelectedEventForView(updatedEvent);
    setEvents(prev => prev.map(e => (e.id === updatedEvent.id ? updatedEvent : e)));
    showToast(`Updated status for ${goatTag} to ${nextStatus}.`, 'success');
  };

  // Mark full event completed
  const handleMarkEventCompleted = (evtId: string) => {
    setEvents(prev =>
      prev.map(e => {
        if (e.id === evtId) {
          const updatedStatuses: Record<string, 'Administered' | 'Pending' | 'Flagged'> = {};
          if (e.individual_statuses) {
            Object.keys(e.individual_statuses).forEach(k => {
              updatedStatuses[k] = 'Administered';
            });
          }
          return {
            ...e,
            status: 'Completed',
            administration_date: new Date().toISOString().split('T')[0],
            individual_statuses: updatedStatuses,
          };
        }
        return e;
      })
    );
    if (selectedEventForView && selectedEventForView.id === evtId) {
      setSelectedEventForView(prev => (prev ? { ...prev, status: 'Completed' } : null));
    }
    showToast('Vaccination event marked as Completed.', 'success');
  };

  // Delete an event
  const handleDeleteEvent = (evtId: string) => {
    setEvents(prev => prev.filter(e => e.id !== evtId));
    if (selectedEventForView?.id === evtId) {
      setSelectedEventForView(null);
    }
    showToast('Vaccination record deleted.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* 1. HEADER SECTION (Theme-aware with Syringe Icon, Title & Description)     */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#0F6E56] dark:bg-emerald-600 flex items-center justify-center text-white shadow-xs shrink-0">
            <Syringe className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-stone-900 dark:text-stone-100 tracking-tight">
              Vaccination Schedule
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-400 mt-0.5 font-normal">
              Manage herd vaccination campaigns, individual vaccinations and booster schedules.
            </p>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. THREE SUMMARY METRIC CARDS (Adaptive Light/Dark Theme)                  */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Upcoming */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 flex items-center gap-4 shadow-xs transition-colors">
          <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-800/40 text-[#0F6E56] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400 block">Upcoming</span>
            <span className="text-2xl sm:text-3xl font-extrabold text-[#0F6E56] dark:text-emerald-400 font-mono tracking-tight">
              {upcomingCount}
            </span>
          </div>
        </div>

        {/* Card 2: Due Today */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 flex items-center gap-4 shadow-xs transition-colors">
          <div className="w-12 h-12 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-100 dark:border-amber-800/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Syringe className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400 block">Due Today</span>
            <span className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400 font-mono tracking-tight">
              {dueTodayCount}
            </span>
          </div>
        </div>

        {/* Card 3: Completed This Month */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 flex items-center gap-4 shadow-xs transition-colors">
          <div className="w-12 h-12 rounded-full bg-sky-50 dark:bg-sky-950/60 border border-sky-100 dark:border-sky-800/40 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-medium text-stone-500 dark:text-stone-400 block">Completed This Month</span>
            <span className="text-2xl sm:text-3xl font-extrabold text-sky-600 dark:text-sky-400 font-mono tracking-tight">
              {completedThisMonthCount}
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. ACTION BUTTONS ROW                                                     */}
      {/* ========================================================================= */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          type="button"
          onClick={() => handleOpenScheduleModal('default')}
          className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Schedule Vaccination</span>
        </button>

        <button
          type="button"
          onClick={() => handleOpenScheduleModal('mass_herd')}
          className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-xl font-semibold text-xs sm:text-sm bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700 shadow-xs transition-colors cursor-pointer"
        >
          <Users className="w-4 h-4 text-stone-500 dark:text-stone-400" />
          <span>Vaccinate Herd</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 4. TABLE SECTION: VACCINATION RECORDS & BOOSTER SCHEDULES                 */}
      {/* ========================================================================= */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden shadow-xs transition-colors">
        {/* Table Header Controls */}
        <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-stone-100 dark:border-stone-800">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 tracking-tight">
              Vaccination Records &amp; Booster Schedules
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Showing {filteredEvents.length > 0 ? `${startIndex + 1}–${endIndex}` : '0'} of {filteredEvents.length} records
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Search Input */}
            <div className="relative min-w-[200px] sm:min-w-[240px]">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search by vaccine, tag number..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Filter Toggle Button */}
            <button
              type="button"
              onClick={() => setIsFilterPanelOpen(prev => !prev)}
              className={`p-2.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                isFilterPanelOpen || scopeFilter !== 'all'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-[#0F6E56] dark:text-emerald-400'
                  : 'bg-stone-50 dark:bg-stone-850 border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
              }`}
              title="Toggle Advanced Filters"
            >
              <Filter className="w-4 h-4" />
            </button>

            {/* Status Dropdown */}
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as any)}
              className="px-3 py-2 text-xs sm:text-sm bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="All">All Statuses</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Completed">Completed</option>
              <option value="Overdue">Overdue</option>
            </select>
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
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-800 text-stone-600 dark:text-stone-400 text-xs font-semibold bg-stone-50 dark:bg-stone-850/50">
                <th className="py-3 px-4 font-medium">Date</th>
                <th className="py-3 px-4 font-medium">Vaccine / Protocol</th>
                <th className="py-3 px-4 font-medium">Target</th>
                <th className="py-3 px-4 font-medium">Animals</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800/80">
              {paginatedEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-400 dark:text-stone-500">
                    <Syringe className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto mb-2" />
                    <p className="font-medium text-stone-700 dark:text-stone-300">No vaccination records found</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                      Click <strong className="text-[#0F6E56] dark:text-emerald-400">+ Schedule Vaccination</strong> or <strong className="text-stone-700 dark:text-stone-300">Vaccinate Herd</strong> above to record your first immunization event.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedEvents.map(evt => (
                  <tr
                    key={evt.id}
                    className="hover:bg-stone-50 dark:hover:bg-stone-800/40 transition-colors"
                  >
                    {/* Date */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-stone-700 dark:text-stone-300 font-mono text-xs flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-stone-400 dark:text-stone-500 shrink-0" />
                      <span>{evt.date}</span>
                    </td>

                    {/* Vaccine / Protocol */}
                    <td className="py-3.5 px-4 whitespace-nowrap font-medium text-stone-900 dark:text-stone-100">
                      <span>{evt.vaccine_name}</span>
                    </td>

                    {/* Target */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-stone-600 dark:text-stone-400">
                      <span>{evt.target_label || (evt.scope === 'all' ? 'Herd' : 'Group')}</span>
                    </td>

                    {/* Animals Count */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-stone-800 dark:text-stone-200 font-mono">
                      <span>{evt.animal_count}</span>
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {evt.status === 'Completed' && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                          Completed
                        </span>
                      )}
                      {evt.status === 'Scheduled' && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60">
                          Scheduled
                        </span>
                      )}
                      {evt.status === 'Overdue' && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60">
                          Overdue
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedEventForView(evt)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-medium text-stone-700 dark:text-stone-200 hover:text-stone-900 dark:hover:text-white bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 border border-stone-200 dark:border-stone-700 transition-colors cursor-pointer"
                      >
                        <span>View</span>
                        <ChevronRight className="w-3.5 h-3.5 text-stone-400" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer with Pagination */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-stone-100 dark:border-stone-800 text-xs text-stone-500 dark:text-stone-400">
          <div className="flex items-center gap-3">
            <span>
              Showing {filteredEvents.length > 0 ? `${startIndex + 1}–${endIndex}` : '0'} of {filteredEvents.length} records
            </span>
            <div className="flex items-center gap-1.5 ml-2">
              <span>Per page:</span>
              <select
                value={pageSize}
                onChange={e => setPageSize(Number(e.target.value))}
                className="px-2 py-1 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-md text-stone-800 dark:text-stone-200 focus:outline-none cursor-pointer"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          {/* Page Buttons */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map(pageNo => (
              <button
                key={pageNo}
                type="button"
                onClick={() => setCurrentPage(pageNo)}
                className={`w-7 h-7 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  currentPage === pageNo
                    ? 'bg-[#0F6E56] dark:bg-emerald-600 text-white font-bold'
                    : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                {pageNo}
              </button>
            ))}

            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-stone-200 dark:border-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 5. SCHEDULE VACCINATION MODAL (Layout from screenshot in app theme)       */}
      {/* ========================================================================= */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-950/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 sm:p-7 shadow-2xl text-stone-900 dark:text-stone-100 max-h-[92vh] overflow-y-auto my-auto space-y-6">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-[#0F6E56] dark:bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                  <Syringe className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 tracking-tight">Schedule Vaccination</h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 font-normal">
                    Create a new vaccination event for your herd.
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

            <form onSubmit={handleSaveEvent} className="space-y-6">
              {/* ----------------------------------------------------------------- */}
              {/* STEP 1: VACCINATION DETAILS                                       */}
              {/* ----------------------------------------------------------------- */}
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#0F6E56] dark:bg-emerald-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                    1
                  </span>
                  <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 tracking-tight">Vaccination Details</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Vaccine / Protocol */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Vaccine / Protocol <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formVaccine}
                      onChange={e => setFormVaccine(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="CD/T Booster">CD/T Booster</option>
                      <option value="PPR Vaccine">PPR Vaccine</option>
                      <option value="Enterotoxemia">Enterotoxemia</option>
                      <option value="FMD Vaccine">FMD Vaccine</option>
                      <option value="CCPP Vaccine">CCPP Vaccine</option>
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
                        className="w-full pl-8 pr-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="all">Entire eligible herd</option>
                        <option value="breeding_does">Breeding Does (Pre-kidding)</option>
                        <option value="kids">Kids &amp; Weaners</option>
                        <option value="bucks">Bucks &amp; Sires</option>
                        <option value="group">Specific Group / Pen</option>
                        <option value="individual">Individual Animal</option>
                      </select>
                      <Users className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Scheduled Date */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Scheduled Date <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        value={formScheduledDate}
                        onChange={e => setFormScheduledDate(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                        required
                      />
                      <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {formVaccine === 'Custom' && (
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Custom Vaccine Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Orf Vaccine / Caseous Lymphadenitis..."
                      value={formCustomVaccine}
                      onChange={e => setFormCustomVaccine(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      required
                    />
                  </div>
                )}

                {formScope === 'group' && (
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Group or Pen Identifier
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Pen 1 Nursery, Breeding Does Pen, North Pasture"
                      value={formTargetGroup}
                      onChange={e => setFormTargetGroup(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}

                {formScope === 'individual' && (
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Select Individual Animal Tag
                    </label>
                    <select
                      value={formSelectedGoats[0] || ''}
                      onChange={e => setFormSelectedGoats(e.target.value ? [e.target.value] : [])}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="">-- Choose Goat from Herd --</option>
                      {goats.map(g => (
                        <option key={g.id} value={g.tag_number}>
                          {g.tag_number} {g.name ? `(${g.name})` : ''} - {g.breed} ({g.gender})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* ----------------------------------------------------------------- */}
              {/* STEP 2: HERD SUMMARY                                              */}
              {/* ----------------------------------------------------------------- */}
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#0F6E56] dark:bg-emerald-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                    2
                  </span>
                  <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 tracking-tight">Herd Summary</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Total Herd */}
                  <div className="bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700/80 rounded-2xl p-4 flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/40 text-[#0F6E56] dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[11px] text-stone-500 dark:text-stone-400 block">Total Herd</span>
                      <span className="text-xl font-bold text-stone-900 dark:text-stone-100 font-mono">{totalHerdCount}</span>
                    </div>
                  </div>

                  {/* Eligible for this vaccine */}
                  <div className="bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700/80 rounded-2xl p-4 flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-full bg-teal-100 dark:bg-teal-950/70 border border-teal-200 dark:border-teal-800/40 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[11px] text-stone-500 dark:text-stone-400 block">Eligible for this vaccine</span>
                      <span className="text-xl font-bold text-stone-900 dark:text-stone-100 font-mono">{eligibleCount}</span>
                    </div>
                  </div>

                  {/* Flagged for review */}
                  <div className="bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700/80 rounded-2xl p-4 flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-800/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[11px] text-stone-500 dark:text-stone-400 block">Flagged for review</span>
                      <span className="text-xl font-bold text-stone-900 dark:text-stone-100 font-mono">{flaggedCount}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ----------------------------------------------------------------- */}
              {/* STEP 3: VACCINE INFORMATION                                       */}
              {/* ----------------------------------------------------------------- */}
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#0F6E56] dark:bg-emerald-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                    3
                  </span>
                  <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 tracking-tight">Vaccine Information</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Manufacturer / Brand */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Manufacturer / Brand <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formManufacturer}
                      onChange={e => setFormManufacturer(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="Boehringer Ingelheim">Boehringer Ingelheim</option>
                      <option value="Zoetis">Zoetis</option>
                      <option value="KEVEVAPI">KEVEVAPI</option>
                      <option value="Bimeda">Bimeda</option>
                      <option value="Merck Animal Health">Merck Animal Health</option>
                      <option value="Hester Biosciences">Hester Biosciences</option>
                      <option value="Indian Immunologicals">Indian Immunologicals</option>
                      <option value="Custom">Other Supplier</option>
                    </select>
                  </div>

                  {/* Batch / Lot Number */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Batch / Lot Number
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Enter batch number"
                        value={formBatchNumber}
                        onChange={e => setFormBatchNumber(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                      />
                      <Tag className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Expiry Date */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Expiry Date
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        value={formExpiryDate}
                        onChange={e => setFormExpiryDate(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                      />
                      <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Dose */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Dose (as per protocol)
                    </label>
                    <select
                      value={formDose}
                      onChange={e => setFormDose(e.target.value)}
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

                  {/* Route */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Route
                    </label>
                    <select
                      value={formRoute}
                      onChange={e => setFormRoute(e.target.value)}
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

              {/* ----------------------------------------------------------------- */}
              {/* STEP 4: ADMINISTERED BY                                           */}
              {/* ----------------------------------------------------------------- */}
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#0F6E56] dark:bg-emerald-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                    4
                  </span>
                  <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 tracking-tight">Administered By</h4>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Administrator / Veterinarian */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Administrator / Veterinarian <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Dr. Sarah Kimani / Farm Vet"
                      value={formAdministrator}
                      onChange={e => setFormAdministrator(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      required
                    />
                  </div>

                  {/* Administration Date */}
                  <div>
                    <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                      Administration Date <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        value={formAdministrationDate}
                        onChange={e => setFormAdministrationDate(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                        required
                      />
                      <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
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
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Save Event &amp; Continue</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. EVENT DETAILS VIEW MODAL (Triggered by "View >" on any row)            */}
      {/* ========================================================================= */}
      {selectedEventForView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-950/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
          <div className="relative w-full max-w-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 sm:p-7 shadow-2xl text-stone-900 dark:text-stone-100 max-h-[92vh] overflow-y-auto my-auto space-y-6">
            
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-2xl bg-[#0F6E56] dark:bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                  <Syringe className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                      {selectedEventForView.vaccine_name}
                    </h3>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        selectedEventForView.status === 'Completed'
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60'
                          : selectedEventForView.status === 'Scheduled'
                          ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60'
                          : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60'
                      }`}
                    >
                      {selectedEventForView.status}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                    Target: {selectedEventForView.target_label} • {selectedEventForView.animal_count} Animals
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
                <span className="text-stone-900 dark:text-stone-100 font-mono font-medium">{selectedEventForView.administration_date || 'Pending'}</span>
              </div>
              <div>
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Dosage &amp; Route</span>
                <span className="text-stone-900 dark:text-stone-100 font-medium">{selectedEventForView.dose || '2 ml SQ'} ({selectedEventForView.route || 'SQ'})</span>
              </div>
              <div>
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Batch Number</span>
                <span className="text-stone-900 dark:text-stone-100 font-mono font-medium">{selectedEventForView.batch_number || 'N/A'}</span>
              </div>
              <div>
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Manufacturer</span>
                <span className="text-stone-900 dark:text-stone-100 font-medium">{selectedEventForView.manufacturer || 'Standard'}</span>
              </div>
              <div>
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Expiry Date</span>
                <span className="text-stone-900 dark:text-stone-100 font-mono font-medium">{selectedEventForView.expiry_date || 'N/A'}</span>
              </div>
              <div className="col-span-2">
                <span className="text-stone-500 dark:text-stone-400 block text-[11px]">Administrator</span>
                <span className="text-stone-900 dark:text-stone-100 font-medium truncate">{selectedEventForView.administrator || 'Farm Vet'}</span>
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
                <span>Enrolled Animals Administration Status:</span>
                <span className="text-stone-500 font-normal">Tap to toggle status</span>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 p-2 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-700">
                {goats.length === 0 ? (
                  <div className="py-4 text-center text-xs text-stone-400">
                    No individual goat tags mapped. All {selectedEventForView.animal_count} animals managed under group protocol.
                  </div>
                ) : (
                  goats.slice(0, Math.min(goats.length, selectedEventForView.animal_count || 10)).map(g => {
                    const st = selectedEventForView.individual_statuses?.[g.tag_number] || (selectedEventForView.status === 'Completed' ? 'Administered' : 'Pending');
                    return (
                      <div
                        key={g.id}
                        className="flex items-center justify-between p-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-stone-900 dark:text-stone-100">{g.tag_number}</span>
                          <span className="text-stone-500 dark:text-stone-400">({g.breed || 'Goat'} • {g.gender || 'Unknown'})</span>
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
                  <button
                    type="button"
                    onClick={() => handleMarkEventCompleted(selectedEventForView.id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Mark All as Completed</span>
                  </button>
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
    </div>
  );
};
