import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useUnits } from '../context/UnitsContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { GoatRecord, QuarantineRecord, QuarantineRoutineItem } from '../types';
import { createInitialQuarantineRoutines } from '../utils/quarantineHelper';
import {
  ShieldAlert,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  ArrowRight,
  Info,
  Calendar,
  MapPin,
  FileText,
  Activity,
  History,
  Layers,
  CheckSquare,
  Square,
  Syringe,
  Stethoscope,
  Pill,
} from 'lucide-react';

interface QuarantineMonitorWidgetProps {
  onNavigateToTasks?: () => void;
  onNavigateToHealth?: () => void;
  onNavigateToRecords?: () => void;
}

export const QuarantineMonitorWidget: React.FC<QuarantineMonitorWidgetProps> = ({
  onNavigateToTasks,
  onNavigateToHealth,
  onNavigateToRecords,
}) => {
  const { goats, health, quarantineRecords, releaseGoatFromQuarantine, updateQuarantineRoutine, updateGoat } = useFarm();
  const { formatCurrency } = useUnits();
  const { runWithLoading } = useActionLoading();

  const [activeViewTab, setActiveViewTab] = useState<'active' | 'history'>('active');
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);
  const [actionErrorMsg, setActionErrorMsg] = useState<string | null>(null);
  const [updatingRoutineKey, setUpdatingRoutineKey] = useState<string | null>(null);

  // Find active goats in quarantine
  const quarantinedGoats = useMemo(() => {
    return goats.filter(g => g.status === 'Quarantine');
  }, [goats]);

  // Released / past quarantine records
  const releasedRecords = useMemo(() => {
    return quarantineRecords.filter(q => q.status === 'Released');
  }, [quarantineRecords]);

  // Helper to calculate days in quarantine and find matching record
  const getQuarantineDetails = (goat: GoatRecord) => {
    const activeRecord = quarantineRecords.find(
      q => q.status === 'Active' && ((q.goat_id || '').toUpperCase() === (goat.tag_number || '').toUpperCase() || q.goat_id === goat.id)
    );

    const goatHealth = health
      .filter(h => h.goat_id.toUpperCase() === goat.tag_number.toUpperCase() || h.goat_id === goat.id)
      .sort((a, b) => new Date(b.checkup_date).getTime() - new Date(a.checkup_date).getTime());
    
    const latestHealth = goatHealth[0];
    const today = new Date();
    
    // Accurate start date:
    // 1. Explicit activeRecord start_date
    // 2. Or goat.quarantine_start_date
    // 3. Or latest health record checkup_date
    // 4. Default to today
    let startDate: Date;
    if (activeRecord?.start_date) {
      const parsed = new Date(activeRecord.start_date);
      startDate = isNaN(parsed.getTime()) ? today : parsed;
    } else if (goat.quarantine_start_date) {
      const parsed = new Date(goat.quarantine_start_date);
      startDate = isNaN(parsed.getTime()) ? today : parsed;
    } else if (latestHealth?.checkup_date) {
      const parsed = new Date(latestHealth.checkup_date);
      startDate = isNaN(parsed.getTime()) ? today : parsed;
    } else {
      startDate = today;
    }

    // Determine target total duration (default 30 days for intake protocol)
    let totalDays = goat.quarantine_days || activeRecord?.quarantine_days || 30;
    if (activeRecord?.expected_end_date && activeRecord.start_date) {
      const startT = new Date(activeRecord.start_date).getTime();
      const endT = new Date(activeRecord.expected_end_date).getTime();
      const diff = Math.round((endT - startT) / (1000 * 60 * 60 * 24));
      if (diff > 0) totalDays = diff;
    }

    const startMidnight = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const diffTime = todayMidnight.getTime() - startMidnight.getTime();
    const diffDays = Math.max(0, Math.floor(diffTime / (1000 * 60 * 60 * 24)));

    const currentDay = Math.min(totalDays, diffDays + 1);
    const daysRemaining = Math.max(0, totalDays - currentDay);
    const progressPercent = Math.min(100, Math.round((currentDay / totalDays) * 100));

    const day7Passed = currentDay >= 7;
    const isReadyForRelease = diffDays >= (totalDays - 1);
    const startDateStr = startDate.toISOString().split('T')[0];
    const routines: QuarantineRoutineItem[] = goat.quarantine_routines || activeRecord?.routines || createInitialQuarantineRoutines(startDateStr);

    return {
      activeRecord,
      totalDays,
      currentDay,
      daysElapsed: diffDays,
      daysRemaining,
      progressPercent,
      day7Passed,
      isReadyForRelease,
      routines,
      group: goat.group || activeRecord?.group || 'A',
      sellerName: goat.seller_name || activeRecord?.seller_name || '',
      purchasePrice: goat.purchase_price ?? activeRecord?.purchase_price,
      penLocation: activeRecord?.pen_location || 'Biosecurity Intake Isolation Bay',
      reason: activeRecord?.reason || latestHealth?.condition || 'New Herd Introduction & Intake Protocol (30-day Quarantine)',
      loggedBy: activeRecord?.logged_by || 'Veterinary Staff',
      startDateStr,
      expectedEndDateStr: activeRecord?.expected_end_date || new Date(startDate.getTime() + totalDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      notes: activeRecord?.notes || latestHealth?.treatment,
    };
  };

  const handleToggleRoutine = async (goatTag: string, routineId: string, currentCompleted: boolean) => {
    const key = `${goatTag}-${routineId}`;
    setUpdatingRoutineKey(key);
    try {
      await updateQuarantineRoutine(goatTag, routineId, !currentCompleted);
      setActionSuccessMsg(`Quarantine routine updated for #${goatTag}`);
      setTimeout(() => setActionSuccessMsg(null), 3000);
    } catch (err: any) {
      setActionErrorMsg(err?.message || 'Failed to update routine');
      setTimeout(() => setActionErrorMsg(null), 4000);
    } finally {
      setUpdatingRoutineKey(null);
    }
  };

  const handleReleaseToHerd = async (goat: GoatRecord, groupTarget: string = goat.group || 'A') => {
    setActionErrorMsg(null);
    try {
      const activeRecord = quarantineRecords.find(
        q => q.status === 'Active' && ((q.goat_id || '').toUpperCase() === (goat.tag_number || '').toUpperCase() || q.goat_id === goat.id)
      );

      await runWithLoading(
        async () => {
          if (activeRecord) {
            await releaseGoatFromQuarantine(activeRecord.id, goat.tag_number);
          } else {
            await releaseGoatFromQuarantine('temp-' + goat.id, goat.tag_number);
          }
          await updateGoat(goat.id, {
            status: 'Active',
            quarantine_start_date: undefined,
            group: groupTarget || goat.group || 'A',
          });
        },
        `Releasing ${goat.tag_number} to Group ${groupTarget}...`,
        'Clearing biosecurity quarantine protocol and assigning to production group'
      );
      setActionSuccessMsg(`Goat #${goat.tag_number} cleared and re-integrated into Group ${groupTarget} in General Herd!`);
      setTimeout(() => setActionSuccessMsg(null), 4000);
    } catch (err: any) {
      console.error('Failed to release goat from quarantine', err);
      setActionErrorMsg(err?.message || 'Failed to release goat from quarantine.');
      setTimeout(() => setActionErrorMsg(null), 6000);
    }
  };

  const getGroupBadgeWidget = (grp?: string) => {
    const raw = (grp || 'A').toUpperCase();
    const g = (raw === 'B' || raw === 'C' || raw === 'D') ? raw : 'A';
    const styles: Record<string, string> = {
      A: 'bg-purple-100 text-purple-800 dark:bg-purple-950/80 dark:text-purple-300 border-purple-300 dark:border-purple-800',
      B: 'bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300 border-blue-300 dark:border-blue-800',
      C: 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border-amber-300 dark:border-amber-800',
      D: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
    };
    return (
      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border shadow-2xs ${styles[g]}`}>
        <Layers className="w-3 h-3" />
        Group {g}
      </span>
    );
  };

  return (
    <div
      id="widget-quarantine-monitor"
      className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs transition-colors space-y-5"
    >
      {/* Header with Navigation and Single Tab State */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-base font-bold text-stone-900 dark:text-white">
                Biosecurity &amp; Quarantine Hub
              </h4>
              {quarantinedGoats.length > 0 ? (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-600 text-white shadow-2xs animate-pulse">
                  {quarantinedGoats.length} in Isolation
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white shadow-2xs">
                  Herd Clear
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Active isolation bays, recovery countdowns, and clinical clearance logs
            </p>
          </div>
        </div>

        {/* View Switcher & Action Navigation */}
        <div className="flex items-center gap-2 self-start sm:self-center">
          <div className="inline-flex p-1 bg-stone-100 dark:bg-stone-800 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveViewTab('active')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                activeViewTab === 'active'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-xs font-bold'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              Active ({quarantinedGoats.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveViewTab('history')}
              className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                activeViewTab === 'history'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-white shadow-xs font-bold'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              Clearance History ({releasedRecords.length})
            </button>
          </div>

          {onNavigateToTasks && (
            <button
              type="button"
              id="btn-quarantine-tasks"
              onClick={onNavigateToTasks}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Quarantine Tasks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Success Notification */}
      {actionSuccessMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionSuccessMsg}</span>
        </div>
      )}

      {/* Error Notification */}
      {actionErrorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{actionErrorMsg}</span>
        </div>
      )}

      {/* VIEW 1: ACTIVE QUARANTINE CASES */}
      {activeViewTab === 'active' && (
        <>
          {quarantinedGoats.length > 0 ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {quarantinedGoats.map(goat => {
                  const details = getQuarantineDetails(goat);

                  return (
                    <div
                      key={goat.id}
                      id={`quarantine-card-${goat.id}`}
                      className="p-4 sm:p-5 rounded-2xl bg-amber-50/50 dark:bg-amber-950/25 border border-amber-200/90 dark:border-amber-800/60 space-y-4 shadow-2xs"
                    >
                      {/* Top Bar: Goat identity & current status badge */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-100 flex items-center justify-center font-bold text-sm">
                            {goat.gender === 'Male' ? '♂' : '♀'}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-extrabold text-stone-900 dark:text-white text-base">
                                #{goat.tag_number}
                              </span>
                              {goat.name && (
                                <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                                  &ldquo;{goat.name}&rdquo;
                                </span>
                              )}
                              <span className="text-[11px] px-2 py-0.5 rounded-md bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-medium">
                                {goat.breed}
                              </span>
                              {getGroupBadgeWidget(details.group)}
                              {details.sellerName && (
                                <span className="text-[11px] px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800/80 text-stone-600 dark:text-stone-400 font-medium">
                                  Seller: {details.sellerName}
                                </span>
                              )}
                              {details.purchasePrice !== undefined && details.purchasePrice !== null && (
                                <span className="text-[11px] px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800/80 text-stone-600 dark:text-stone-400 font-mono font-medium">
                                  Cost: {formatCurrency(details.purchasePrice)}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-amber-800 dark:text-amber-300 font-medium mt-0.5 flex items-center gap-1.5">
                              <Activity className="w-3.5 h-3.5 shrink-0" />
                              <span>{details.reason}</span>
                            </div>
                          </div>
                        </div>

                        <span
                          className={`px-2.5 py-1 rounded-xl text-xs font-extrabold font-mono shrink-0 ${
                            details.isReadyForRelease
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300'
                          }`}
                        >
                          {details.isReadyForRelease ? 'Clearance Due' : `Day ${details.currentDay} of ${details.totalDays}`}
                        </span>
                      </div>

                      {/* Pen Location & Timeline Details */}
                      <div className="grid grid-cols-2 gap-2 text-xs bg-white/70 dark:bg-stone-850/70 p-3 rounded-xl border border-amber-100 dark:border-amber-900/40">
                        <div className="flex items-center gap-1.5 text-stone-700 dark:text-stone-300">
                          <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="truncate"><strong>Pen:</strong> {details.penLocation}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-stone-700 dark:text-stone-300">
                          <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="truncate"><strong>Isolated:</strong> {details.startDateStr}</span>
                        </div>
                      </div>

                      {/* Countdown & Progress Bar */}
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold text-stone-700 dark:text-stone-300">
                          <span>Protocol Progress</span>
                          <span>{details.progressPercent}% ({details.daysRemaining} days remaining)</span>
                        </div>
                        <div className="w-full h-2.5 bg-stone-200 dark:bg-stone-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              details.isReadyForRelease
                                ? 'bg-emerald-500'
                                : details.day7Passed
                                ? 'bg-amber-500'
                                : 'bg-amber-400'
                            }`}
                            style={{ width: `${details.progressPercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Milestones and Clinical Checkpoints */}
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div
                          className={`p-2 rounded-lg border flex items-center gap-1.5 ${
                            details.day7Passed
                              ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 font-medium'
                              : 'bg-stone-50 dark:bg-stone-800/60 border-stone-200 dark:border-stone-700 text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Day 7 Review: {details.day7Passed ? 'Passed' : 'Pending'}</span>
                        </div>

                        <div
                          className={`p-2 rounded-lg border flex items-center gap-1.5 ${
                            details.isReadyForRelease
                              ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 font-medium'
                              : 'bg-stone-50 dark:bg-stone-800/60 border-stone-200 dark:border-stone-700 text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>Clearance: {details.isReadyForRelease ? 'Authorized' : `${details.daysRemaining}d wait`}</span>
                        </div>
                      </div>

                      {/* Clinical Notes if available */}
                      {details.notes && (
                        <div className="text-[11px] text-stone-600 dark:text-stone-400 bg-white/60 dark:bg-stone-850/50 p-2.5 rounded-lg border border-stone-200/60 dark:border-stone-800 flex items-start gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                          <span><strong>Notes:</strong> {details.notes}</span>
                        </div>
                      )}

                      {/* Quarantine Medical Checkups & Normal Intake Routines (Deworming, Vaccine, Health Screening) */}
                      <div className="space-y-2 pt-1 border-t border-amber-200/50 dark:border-amber-800/40">
                        <div className="flex items-center justify-between text-xs font-bold text-stone-700 dark:text-stone-300">
                          <span className="flex items-center gap-1.5">
                            <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
                            Quarantine Medical Checkups &amp; Routines:
                          </span>
                          <span className="text-[11px] font-mono text-stone-500">
                            {details.routines.filter(r => r.completed).length} / {details.routines.length} completed
                          </span>
                        </div>
                        <div className="space-y-1.5 bg-white/70 dark:bg-stone-850/80 p-2.5 rounded-xl border border-amber-200/70 dark:border-amber-900/40">
                          {details.routines.map(routine => {
                            const isUpdating = updatingRoutineKey === `${goat.tag_number}-${routine.id}`;
                            return (
                              <button
                                key={routine.id}
                                type="button"
                                disabled={isUpdating}
                                onClick={() => handleToggleRoutine(goat.tag_number, routine.id, routine.completed)}
                                className={`w-full flex items-center justify-between p-2 rounded-lg text-xs text-left transition-colors cursor-pointer ${
                                  routine.completed
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200/80 dark:border-emerald-800/60'
                                    : 'bg-stone-50/80 dark:bg-stone-800/60 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-750 border border-stone-200/60 dark:border-stone-700/60'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  {routine.completed ? (
                                    <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                                  ) : (
                                    <Square className="w-4 h-4 text-stone-400 shrink-0" />
                                  )}
                                  <span className={routine.completed ? 'line-through text-stone-500 dark:text-stone-400' : 'font-medium'}>
                                    {routine.name}
                                  </span>
                                </div>
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded capitalize ${
                                  routine.completed
                                    ? 'bg-emerald-200/60 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-300'
                                    : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                                }`}>
                                  {routine.completed ? 'Completed' : routine.category}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Action Bar with Single Release Action */}
                      <div className="pt-2 border-t border-amber-200/60 dark:border-amber-800/50 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-stone-500 dark:text-stone-400">
                          Assigned to: <strong>Group {details.group}</strong> • Logged by: {details.loggedBy}
                        </span>
                        <button
                          type="button"
                          id={`btn-release-${goat.id}`}
                          onClick={() => handleReleaseToHerd(goat, details.group)}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Clear into Group {details.group}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Informative biosecurity protocol guideline */}
              <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700 text-xs text-stone-600 dark:text-stone-300 flex items-center gap-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Standard Biosecurity Protocol:</strong> Isolate all newly arriving stock or clinical cases for 14 continuous days. To isolate additional animals, use the <strong>Isolate Animal</strong> button in the page header above.
                </span>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/60 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 text-center sm:text-left">
                <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h5 className="text-sm font-extrabold text-emerald-950 dark:text-emerald-100">
                    0 Animals in Isolation — General Herd Bio-Security Clear
                  </h5>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                    All herd livestock are currently authorized in general paddocks with zero contagious cases. To isolate an animal, use the <strong>Isolate Animal</strong> button in the page header.
                  </p>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* VIEW 2: QUARANTINE CLEARANCE HISTORY & AUDIT LOG */}
      {activeViewTab === 'history' && (
        <div className="space-y-4">
          {releasedRecords.length === 0 ? (
            <div className="p-8 text-center rounded-2xl bg-stone-50 dark:bg-stone-800/40 border border-dashed border-stone-300 dark:border-stone-700 space-y-2">
              <History className="w-8 h-8 text-stone-400 mx-auto" />
              <h5 className="text-sm font-bold text-stone-700 dark:text-stone-300">
                No past quarantine clearance records yet
              </h5>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                When quarantined animals complete their isolation protocol and are cleared into the general herd, their biosecurity history will be audited here.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-stone-100/90 dark:bg-stone-800/90 text-stone-700 dark:text-stone-300 font-bold border-b border-stone-200 dark:border-stone-700">
                    <th className="py-2.5 px-3">Goat Tag</th>
                    <th className="py-2.5 px-3">Isolation Bay</th>
                    <th className="py-2.5 px-3">Isolation Reason</th>
                    <th className="py-2.5 px-3">Start Date</th>
                    <th className="py-2.5 px-3">Cleared Date</th>
                    <th className="py-2.5 px-3">Authorized By</th>
                    <th className="py-2.5 px-3 text-right">Biosecurity Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {releasedRecords.map(record => (
                    <tr
                      key={record.id}
                      className="hover:bg-stone-50 dark:hover:bg-stone-800/50 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-bold text-stone-900 dark:text-stone-100">
                        #{record.goat_id} {record.goat_name ? `(${record.goat_name})` : ''}
                      </td>
                      <td className="py-2.5 px-3 text-stone-600 dark:text-stone-400">
                        {record.pen_location}
                      </td>
                      <td className="py-2.5 px-3 text-stone-700 dark:text-stone-300 font-medium">
                        {record.reason}
                      </td>
                      <td className="py-2.5 px-3 text-stone-500 font-mono">
                        {record.start_date}
                      </td>
                      <td className="py-2.5 px-3 text-emerald-700 dark:text-emerald-400 font-mono font-semibold">
                        {record.released_date ? record.released_date.split('T')[0] : 'Cleared'}
                      </td>
                      <td className="py-2.5 px-3 text-stone-600 dark:text-stone-400">
                        {record.logged_by}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Cleared to Herd</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
