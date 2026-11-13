import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import {
  ShieldAlert,
  X,
  AlertTriangle,
  Clock,
  MapPin,
  FileText,
  CheckCircle2,
  Calendar
} from 'lucide-react';
import {
  getSoldOrDeadIdentifiers,
  isIdentifierSoldOrDead,
  isGoatStatusExited,
} from '../utils/healthMetricsHelper';

interface QuarantineActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultGoatTag?: string;
}

export const QuarantineActionModal: React.FC<QuarantineActionModalProps> = ({
  isOpen,
  onClose,
  defaultGoatTag = '',
}) => {
  const { goats, sales, mortalities, kidGrowthRecords, isolateGoatToQuarantine, activeRole, activeStaffUser, user } = useFarm();
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();

  const [selectedTag, setSelectedTag] = useState<string>(defaultGoatTag);
  const [reason, setReason] = useState<string>('Clinical Illness / Symptoms');
  const [penLocation, setPenLocation] = useState<string>('Isolation Pen 1 (Sick Bay)');
  const [durationDays, setDurationDays] = useState<number>(30);
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    if (defaultGoatTag) {
      const clean = defaultGoatTag.replace(/^#+/, '').trim().toUpperCase();
      const matched = goats.find(
        g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === clean
      );
      setSelectedTag(matched ? matched.tag_number : defaultGoatTag);
    } else {
      setSelectedTag('');
    }
  }, [isOpen, defaultGoatTag, goats]);

  if (!isOpen) return null;

  const soldOrDeadIds = getSoldOrDeadIdentifiers(goats, sales, mortalities, kidGrowthRecords);

  // Active herd animals available for quarantine (excluding dead, sold, awaiting vet, or already quarantined)
  const availableGoats = goats.filter(
    g =>
      !isGoatStatusExited(g.status, g.death_date) &&
      !isIdentifierSoldOrDead(g.tag_number, soldOrDeadIds) &&
      !isIdentifierSoldOrDead(g.id, soldOrDeadIds) &&
      g.status !== 'Quarantine' &&
      g.status !== 'Awaiting Vet' &&
      !g.awaiting_vet_confirmation
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTag.trim()) {
      showToast('Please select or specify a goat to isolate.', 'warning');
      return;
    }
    const cleanSelected = selectedTag.replace(/^#+/, '').trim().toUpperCase();
    const targetGoat = goats.find(
      g => (g.tag_number || '').replace(/^#+/, '').trim().toUpperCase() === cleanSelected || g.id === selectedTag.trim()
    );
    if (
      isIdentifierSoldOrDead(cleanSelected, soldOrDeadIds) ||
      (targetGoat && (isGoatStatusExited(targetGoat.status, targetGoat.death_date) || isIdentifierSoldOrDead(targetGoat.tag_number, soldOrDeadIds) || isIdentifierSoldOrDead(targetGoat.id, soldOrDeadIds)))
    ) {
      showToast('Cannot quarantine an animal that is already Sold or Deceased.', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      await runWithLoading(
        () =>
          isolateGoatToQuarantine(
            selectedTag.trim(),
            reason,
            penLocation,
            durationDays,
            notes.trim()
          ),
        `Isolating Goat #${selectedTag} to Quarantine...`,
        `Assigned to ${penLocation} • 30-day biosecurity protocol`
      );

      showToast(`Goat #${selectedTag} has been placed into Quarantine (${penLocation}).`, 'success');
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Failed to isolate goat.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentUserName = user?.owner_name || activeStaffUser?.full_name || (activeRole === 'Owner' ? 'Farm Owner' : activeRole === 'Vet' ? 'Veterinary Officer' : 'Farm Staff');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-amber-600 to-rose-600 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white leading-tight">
                Quick Quarantine Action
              </h2>
              <p className="text-xs text-white/80">
                Isolate livestock for biosecurity, clinical recovery, or observation
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4 text-stone-900 dark:text-white">
          {/* User badge */}
          <div className="p-3 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/80 dark:border-stone-700/80 flex items-center justify-between text-xs">
            <span className="text-stone-500 dark:text-stone-400">Action logged by:</span>
            <span className="font-bold text-stone-800 dark:text-stone-200">
              {currentUserName} <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">({activeRole})</span>
            </span>
          </div>

          {/* Select Goat */}
          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
              Select Livestock to Isolate *
            </label>
            <select
              value={selectedTag}
              onChange={e => setSelectedTag(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm font-medium focus:ring-2 focus:ring-amber-500 outline-hidden"
            >
              <option value="">-- Choose Goat from Herd --</option>
              {availableGoats.map(g => (
                <option key={g.id} value={g.tag_number}>
                  {g.tag_number.replace(/^#+/, '')} {g.name ? `(${g.name})` : ''} — {g.breed} {g.gender} {g.status === 'Quarantine' ? '[Currently Quarantined]' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
              Reason for Quarantine *
            </label>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm font-medium focus:ring-2 focus:ring-amber-500 outline-hidden"
            >
              <option value="Clinical Illness / Symptoms">Clinical Illness / Unwell (Fever, Cough, Diarrhea)</option>
              <option value="Suspected Contagious Infection">Suspected Contagious Infection (Biosecurity Alert)</option>
              <option value="New Arrival Acclimatization">New Arrival / External Stock (Prevent herd transmission)</option>
              <option value="Post-Treatment Recovery">Post-Surgery / Veterinary Procedure Recovery</option>
              <option value="Observation & Diagnostics">General Observation & Diagnostic Screening</option>
              <option value="Behavioral / Aggression Isolation">Aggressive Behavior / Pen Separation</option>
            </select>
          </div>

          {/* Quarantine Pen Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                Isolation Location / Pen *
              </label>
              <select
                value={penLocation}
                onChange={e => setPenLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm font-medium focus:ring-2 focus:ring-amber-500 outline-hidden"
              >
                <option value="Isolation Pen 1 (Sick Bay)">Isolation Pen 1 (Sick Bay)</option>
                <option value="Isolation Pen 2">Isolation Pen 2</option>
                <option value="North Quarantine Shed">North Quarantine Shed</option>
                <option value="Solitary Recovery Paddock">Solitary Recovery Paddock</option>
                <option value="Barn Bay Q">Barn Bay Q</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
                Isolation Period *
              </label>
              <select
                value={durationDays}
                onChange={e => setDurationDays(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm font-medium focus:ring-2 focus:ring-amber-500 outline-hidden"
              >
                <option value={30}>30 Days (Standard 30-day biosecurity protocol)</option>
                <option value={21}>21 Days (Extended observation)</option>
                <option value={14}>14 Days (Standard clinical observation)</option>
                <option value={7}>7 Days (Short checkup isolation)</option>
              </select>
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1.5">
              Clinical Symptoms &amp; Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="e.g. Exhibiting mild nasal discharge, isolated from Main Pen 3, separate feeding bucket assigned..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-sm focus:ring-2 focus:ring-amber-500 outline-hidden placeholder:text-stone-400"
            />
          </div>

          {/* Form Actions */}
          <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 font-semibold text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>Isolating...</span>
              ) : (
                <>
                  <ShieldAlert className="w-4 h-4" />
                  <span>Confirm Quarantine Isolation</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
