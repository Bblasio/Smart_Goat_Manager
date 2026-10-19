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
} from 'lucide-react';
import { useFarm } from '../../context/FarmContext';
import { useToast } from '../../context/ToastContext';
import { useActionLoading } from '../../context/ActionLoadingContext';
import { VaccinationEvent } from '../../types';

interface VaccinationScheduleModuleProps {
  onNavigateToTasks?: () => void;
  onNavigateToRecords?: () => void;
}

export const VaccinationScheduleModule: React.FC<VaccinationScheduleModuleProps> = () => {
  const {
    goats,
    user,
    vaccinationEvents,
    addVaccinationEvent,
    updateVaccinationEvent,
    deleteVaccinationEvent,
    activeRole,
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
  // Zero mock data, zero prepopulated entries, zero artificial health bridge!
  const events = vaccinationEvents;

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

  // Form State
  const [formVaccine, setFormVaccine] = useState('CD/T Booster');
  const [formCustomVaccine, setFormCustomVaccine] = useState('');
  const [formScope, setFormScope] = useState<'all' | 'breeding_does' | 'kids' | 'bucks' | 'group' | 'individual'>('all');
  const [formScheduledDate, setFormScheduledDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [formInitialStatus, setFormInitialStatus] = useState<'Scheduled' | 'Completed'>('Scheduled');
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

  // Real herd counts (strictly from real goats on farm)
  const activeGoatsOnFarm = useMemo(() => {
    return goats.filter(g => g.status !== 'Dead' && g.status !== 'Sold');
  }, [goats]);

  const totalHerdCount = activeGoatsOnFarm.length;

  const flaggedGoats = useMemo(() => {
    return activeGoatsOnFarm.filter(g => g.status === 'Quarantine');
  }, [activeGoatsOnFarm]);

  const flaggedCount = flaggedGoats.length;

  // Real eligible count dynamically calculated based on selected scope
  const eligibleGoats = useMemo(() => {
    if (formScope === 'breeding_does') {
      return activeGoatsOnFarm.filter(g => g.gender === 'Female' && g.status !== 'Quarantine');
    }
    if (formScope === 'kids') {
      return activeGoatsOnFarm.filter(
        g => g.group === 'Kids' || g.group === 'Nursery' || (g.dob && Date.now() - new Date(g.dob).getTime() < 180 * 86400000)
      );
    }
    if (formScope === 'bucks') {
      return activeGoatsOnFarm.filter(g => g.gender === 'Male' && g.status !== 'Quarantine');
    }
    if (formScope === 'individual') {
      return activeGoatsOnFarm.filter(g => formSelectedGoats.includes(g.tag_number));
    }
    return activeGoatsOnFarm.filter(g => g.status !== 'Quarantine');
  }, [formScope, activeGoatsOnFarm, formSelectedGoats]);

  const eligibleCount = eligibleGoats.length;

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
      setFormInitialStatus('Scheduled');
      setFormNotes('');
    } else {
      setFormVaccine('CD/T Booster');
      setFormScope('all');
      setFormScheduledDate(today);
      setFormAdministrationDate(today);
      setFormInitialStatus('Scheduled');
      setFormNotes('');
    }
    setFormBatchNumber('');
    setFormExpiryDate(new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0]);
    setFormSelectedGoats([]);
    setFormTargetGroup('');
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

    const today = new Date().toISOString().split('T')[0];
    const isCompleted = formInitialStatus === 'Completed';
    // If user chose Scheduled, the status is strictly Scheduled (or Overdue if scheduled in the past)
    const eventStatus: 'Scheduled' | 'Completed' | 'Overdue' = isCompleted
      ? 'Completed'
      : (formScheduledDate < today ? 'Overdue' : 'Scheduled');

    let targetLabel = 'Herd';
    if (formScope === 'group') targetLabel = formTargetGroup ? `Group (${formTargetGroup})` : 'Herd (Group)';
    else if (formScope === 'individual') targetLabel = 'Individual';
    else if (formScope === 'breeding_does') targetLabel = 'Breeding Does';
    else if (formScope === 'kids') targetLabel = 'Kids & Weaners';
    else if (formScope === 'bucks') targetLabel = 'Bucks & Sires';

    const enrolledTags = eligibleGoats.map(g => g.tag_number);
    const indStatuses: Record<string, 'Administered' | 'Pending' | 'Flagged'> = {};
    enrolledTags.forEach(tag => {
      indStatuses[tag] = isCompleted ? 'Administered' : 'Pending';
    });

    try {
      await runWithLoading(
        async () => {
          await addVaccinationEvent({
            date: formScheduledDate,
            vaccine_name: finalVaccine,
            protocol: `${finalVaccine} Immunization Protocol`,
            scope: formScope,
            target_label: targetLabel,
            target_group: formTargetGroup || undefined,
            animal_count: eligibleGoats.length,
            goat_ids: enrolledTags,
            status: eventStatus,
            notes: formNotes.trim() || undefined,
            manufacturer: formManufacturer,
            batch_number: formBatchNumber.trim() || undefined,
            expiry_date: formExpiryDate || undefined,
            dose: formDose,
            route: formRoute,
            administrator: formAdministrator,
            administration_date: isCompleted ? formAdministrationDate : undefined,
            individual_statuses: indStatuses,
          });
        },
        `Saving ${eventStatus.toLowerCase()} vaccination "${finalVaccine}"...`,
        'Syncing schedule to Realtime Database'
      );

      showToast(`Vaccination event "${finalVaccine}" saved with status: ${eventStatus}!`, 'success');
      setIsScheduleModalOpen(false);
    } catch (err: any) {
      showToast(err?.message || 'Failed to save vaccination event.', 'error');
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

  // Mark full event completed
  const handleMarkEventCompleted = async (evtId: string) => {
    const today = new Date().toISOString().split('T')[0];
    const targetEvt = events.find(e => e.id === evtId) || selectedEventForView;
    if (!targetEvt) return;

    const updatedStatuses: Record<string, 'Administered' | 'Pending' | 'Flagged'> = {};
    if (targetEvt.individual_statuses) {
      Object.keys(targetEvt.individual_statuses).forEach(k => {
        updatedStatuses[k] = 'Administered';
      });
    }

    try {
      await runWithLoading(
        async () => {
          await updateVaccinationEvent(evtId, {
            status: 'Completed',
            administration_date: today,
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

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* 1. TOP CARDS: 3 HERO METRICS CARDS                                        */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Upcoming Vaccinations */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-sky-50 dark:bg-sky-950/60 border border-sky-100 dark:border-sky-800/40 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block">
              Upcoming
            </span>
            <span className="text-2xl font-black text-stone-900 dark:text-stone-100 font-mono">
              {upcomingCount}
            </span>
            <span className="text-[11px] text-stone-400 dark:text-stone-500 block mt-0.5">
              Scheduled future events
            </span>
          </div>
        </div>

        {/* Card 2: Due Today */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-100 dark:border-amber-800/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block">
              Due Today
            </span>
            <span className="text-2xl font-black text-stone-900 dark:text-stone-100 font-mono">
              {dueTodayCount}
            </span>
            <span className="text-[11px] text-stone-400 dark:text-stone-500 block mt-0.5">
              Requires administration
            </span>
          </div>
        </div>

        {/* Card 3: Completed This Month */}
        <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-800/40 text-[#0F6E56] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block">
              Completed (This Month)
            </span>
            <span className="text-2xl font-black text-stone-900 dark:text-stone-100 font-mono">
              {completedThisMonthCount}
            </span>
            <span className="text-[11px] text-stone-400 dark:text-stone-500 block mt-0.5">
              Animals immunized
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. MAIN CARD: TABLE & ACTIONS HEADER                                     */}
      {/* ========================================================================= */}
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl shadow-xs overflow-hidden">
        {/* Table Card Header with Action Buttons on Top Right */}
        <div className="p-4 sm:p-5 border-b border-stone-200 dark:border-stone-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 tracking-tight flex items-center gap-2">
              <Syringe className="w-5 h-5 text-[#0F6E56] dark:text-emerald-400" />
              <span>Vaccination Records &amp; Booster Schedules</span>
            </h3>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Showing {filteredEvents.length === 0 ? '0' : `${startIndex + 1}–${endIndex}`} of {filteredEvents.length} records
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Search Input */}
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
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

            {/* Action Buttons: Schedule Vaccination */}
            <button
              type="button"
              id="btn-schedule-vaccination"
              onClick={() => handleOpenScheduleModal('default')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Schedule Vaccination</span>
            </button>

            {/* Mass Herd Vaccination */}
            <button
              type="button"
              id="btn-vaccinate-herd"
              onClick={() => handleOpenScheduleModal('mass_herd')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stone-200 dark:border-stone-700 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
              <span>Vaccinate Herd</span>
            </button>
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
                className="text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 underline ml-2"
              >
                Reset Scope
              </button>
            )}
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-850/50 text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Vaccine / Protocol</th>
                <th className="py-3 px-4">Target</th>
                <th className="py-3 px-4">Animals</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
              {paginatedEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-400 dark:text-stone-500">
                    <Syringe className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto mb-2" />
                    <p className="font-medium text-stone-700 dark:text-stone-300">No vaccination records found</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                      Click <strong className="text-[#0F6E56] dark:text-emerald-400">+ Schedule Vaccination</strong> or <strong className="text-stone-700 dark:text-stone-300">Vaccinate Herd</strong> above to schedule your first immunization event.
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
      {/* 5-STEP SCHEDULE MODAL FORM                                                */}
      {/* ========================================================================= */}
      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-stone-950/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
          <div className="relative w-full max-w-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl p-6 sm:p-7 shadow-2xl text-stone-900 dark:text-stone-100 max-h-[92vh] overflow-y-auto my-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#0F6E56] dark:bg-emerald-600 flex items-center justify-center text-white shrink-0 shadow-xs">
                  <Syringe className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                    Schedule Herd Vaccination
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Configure schedule date, vaccine protocol, herd target &amp; status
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
              {/* STEP 1: SCHEDULE DETAILS */}
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#0F6E56] dark:bg-emerald-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                    1
                  </span>
                  <h4 className="text-sm font-bold text-stone-900 dark:text-stone-100 tracking-tight">Schedule Details</h4>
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

                  {/* Event Status Choice: Scheduled vs Completed */}
                  <div className="sm:col-span-3 bg-stone-50 dark:bg-stone-850 p-3.5 rounded-2xl border border-stone-200 dark:border-stone-700">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-stone-300 block mb-1.5">
                      Status to Assign <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-6">
                      <label className="flex items-center gap-2 cursor-pointer text-xs">
                        <input
                          type="radio"
                          name="eventStatus"
                          value="Scheduled"
                          checked={formInitialStatus === 'Scheduled'}
                          onChange={() => setFormInitialStatus('Scheduled')}
                          className="text-[#0F6E56] focus:ring-emerald-500"
                        />
                        <span className="font-bold text-sky-700 dark:text-sky-400">Scheduled</span>
                        <span className="text-stone-500 text-[11px]">(Upcoming / Pending administration)</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer text-xs">
                        <input
                          type="radio"
                          name="eventStatus"
                          value="Completed"
                          checked={formInitialStatus === 'Completed'}
                          onChange={() => setFormInitialStatus('Completed')}
                          className="text-[#0F6E56] focus:ring-emerald-500"
                        />
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">Completed</span>
                        <span className="text-stone-500 text-[11px]">(Already administered to herd)</span>
                      </label>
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
                      {activeGoatsOnFarm.map(g => (
                        <option key={g.id} value={g.tag_number}>
                          {g.tag_number} {g.name ? `(${g.name})` : ''} - {g.breed} ({g.gender})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* STEP 2: HERD SUMMARY */}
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

              {/* STEP 3: VACCINE INFORMATION */}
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

              {/* STEP 4: ADMINISTERED BY */}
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
                      Administration Date {formInitialStatus === 'Completed' && <span className="text-rose-500">*</span>}
                    </label>
                    <div className="relative">
                      <input
                        type="date"
                        value={formAdministrationDate}
                        onChange={e => setFormAdministrationDate(e.target.value)}
                        className="w-full pl-8 pr-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono"
                      />
                      <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* Notes */}
                <div>
                  <label className="text-[11px] font-semibold text-stone-600 dark:text-stone-400 block mb-1">
                    Clinical Notes / Observations
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Enter any notes on vaccination storage, adverse reactions or booster instructions..."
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
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800/60">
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
                <span className="text-stone-500 font-normal">Tap to toggle individual status</span>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 p-2 bg-stone-50 dark:bg-stone-850 rounded-2xl border border-stone-200 dark:border-stone-700">
                {activeGoatsOnFarm.length === 0 ? (
                  <div className="py-4 text-center text-xs text-stone-400">
                    No individual goat tags mapped. All {selectedEventForView.animal_count} animals managed under group protocol.
                  </div>
                ) : (
                  activeGoatsOnFarm.slice(0, Math.min(activeGoatsOnFarm.length, selectedEventForView.animal_count || 10)).map(g => {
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
