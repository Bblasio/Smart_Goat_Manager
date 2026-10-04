import React, { useState } from 'react';
import {
  Bell,
  X,
  Activity,
  Syringe,
  Calendar,
  Clock,
  ChevronRight,
  ShieldCheck,
  Check,
  Stethoscope,
  Wheat,
  Pill,
  CheckSquare,
  AlertTriangle
} from 'lucide-react';
import { FarmNotification } from '../utils/notificationHelper';
import { AppView } from '../types';

interface NotificationCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: FarmNotification[];
  todayNotifications: FarmNotification[];
  upcomingNotifications: FarmNotification[];
  dismissedIds: string[];
  onDismiss: (id: string) => void;
  onDismissAllToday: () => void;
  onNavigate?: (view: AppView, subTab?: string) => void;
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  isOpen,
  onClose,
  todayNotifications,
  upcomingNotifications,
  dismissedIds,
  onDismiss,
  onDismissAllToday,
  onNavigate,
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | 'breeding' | 'health' | 'feed_supply'>('all');

  if (!isOpen) return null;

  // Filter out dismissed notifications
  const activeToday = todayNotifications.filter(n => !dismissedIds.includes(n.id));
  const activeUpcoming = upcomingNotifications.filter(n => !dismissedIds.includes(n.id));

  const matchesFilter = (n: FarmNotification) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'breeding') return n.type === 'breeding';
    if (activeFilter === 'health') return n.type === 'health' || n.type === 'vaccination';
    if (activeFilter === 'feed_supply') return n.type === 'feed' || n.type === 'medicine';
    return true;
  };

  const filteredToday = activeToday.filter(matchesFilter).slice().sort((a, b) => a.daysDiff - b.daysDiff);
  const filteredUpcoming = activeUpcoming.filter(matchesFilter).slice().sort((a, b) => a.daysDiff - b.daysDiff);

  const handleActionClick = (notif: FarmNotification) => {
    onClose();
    if (!onNavigate) return;
    if (notif.targetView) {
      onNavigate(notif.targetView, notif.targetSubTab);
    } else if (notif.type === 'breeding') {
      onNavigate('breeding_estimator', 'pregnancy_kidding');
    } else if (notif.type === 'vaccination') {
      onNavigate('health_vet', 'vaccinations');
    } else if (notif.type === 'health') {
      onNavigate('health_vet', 'checkups');
    } else if (notif.type === 'feed') {
      onNavigate('feed_supply', 'feeds');
    } else if (notif.type === 'medicine') {
      onNavigate('feed_supply', 'meds');
    } else {
      onNavigate('dashboard');
    }
  };

  const getNotificationIcon = (notif: FarmNotification) => {
    if (notif.type === 'breeding') return <Activity className="w-5 h-5" />;
    if (notif.type === 'vaccination') return <Syringe className="w-5 h-5" />;
    if (notif.type === 'health') return <Stethoscope className="w-5 h-5" />;
    if (notif.type === 'feed') return <Wheat className="w-5 h-5" />;
    if (notif.type === 'medicine') return <Pill className="w-5 h-5" />;
    return <CheckSquare className="w-5 h-5" />;
  };

  const getActionLabel = (notif: FarmNotification) => {
    if (notif.targetSubTab === 'pregnancy_kidding') return 'View in Pregnancy & Kidding';
    if (notif.targetSubTab === 'mating_breeding') return 'View in Mating & Breeding';
    if (notif.targetSubTab === 'vaccinations') return 'View Vaccination Schedule';
    if (notif.targetSubTab === 'checkups') return 'View Health Checkups';
    if (notif.targetSubTab === 'feeds') return 'View Feed Stockpile';
    if (notif.targetSubTab === 'meds') return 'View Medication Inventory';
    if (notif.targetView === 'tasks') return 'Open Farm Tasks';
    return 'Go to Page';
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-stone-900/60 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl my-6 animate-fade-in text-stone-900 dark:text-stone-100"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center relative">
              <Bell className="w-5 h-5" />
              {activeToday.length > 0 && (
                <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-rose-500 border-2 border-white dark:border-stone-900 animate-pulse" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg text-stone-900 dark:text-white">
                  Farm Alerts &amp; Reminders
                </h3>
                {activeToday.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    {activeToday.length} Active Now
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Scheduled kidding dates, clinical followups, low feed stock, and medication alerts
              </p>
            </div>
          </div>

          <button
            type="button"
            id="btn-close-notification-modal"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter Bar & Quick Actions */}
        <div className="px-5 py-3 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            <button
              type="button"
              id="filter-notif-all"
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                activeFilter === 'all'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              All Alerts ({activeToday.length + activeUpcoming.length})
            </button>
            <button
              type="button"
              id="filter-notif-breeding"
              onClick={() => setActiveFilter('breeding')}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap inline-flex items-center gap-1 transition-all ${
                activeFilter === 'breeding'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Breeding</span>
            </button>
            <button
              type="button"
              id="filter-notif-health"
              onClick={() => setActiveFilter('health')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1 transition-all ${
                activeFilter === 'health'
                  ? 'bg-emerald-700 text-white shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              <Syringe className="w-3.5 h-3.5" />
              <span>Health &amp; Vaccines</span>
            </button>
            <button
              type="button"
              id="filter-notif-feed-supply"
              onClick={() => setActiveFilter('feed_supply')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1 transition-all ${
                activeFilter === 'feed_supply'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              <Wheat className="w-3.5 h-3.5" />
              <span>Feed &amp; Pharmacy</span>
            </button>
          </div>

          {activeToday.length > 0 && (
            <button
              type="button"
              id="btn-dismiss-all-today"
              onClick={onDismissAllToday}
              className="text-xs text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 font-medium inline-flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Dismiss All</span>
            </button>
          )}
        </div>

        {/* Modal Body / Notification List */}
        <div className="p-5 sm:p-6 space-y-6 max-h-[60vh] overflow-y-auto">
          {/* SECTION 1: ACTIVE / TODAY'S REMINDERS */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-3 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-rose-500" />
              <span>Immediate Attention Required</span>
              <span className="text-stone-400 font-normal">({filteredToday.length})</span>
            </h4>

            {filteredToday.length === 0 ? (
              <div className="p-6 rounded-2xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200 dark:border-stone-800 text-center">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center mb-2">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                  No immediate alerts for today
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                  All farm routines, gestations, and medication stocks are within normal parameters.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredToday.map(notif => {
                  const isUrgent = notif.priority === 'urgent';
                  const bgClass = isUrgent
                    ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60'
                    : notif.type === 'feed'
                    ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60'
                    : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60';

                  const badgeClass = isUrgent
                    ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                    : notif.type === 'feed'
                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                    : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';

                  const iconBg = isUrgent
                    ? 'bg-rose-600 text-white'
                    : notif.type === 'feed'
                    ? 'bg-amber-600 text-white'
                    : 'bg-emerald-700 text-white';

                  return (
                    <div
                      key={notif.id}
                      className={`p-4 rounded-2xl border transition-all ${bgClass}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${iconBg}`}>
                            {getNotificationIcon(notif)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${badgeClass}`}>
                                {notif.badge}
                              </span>
                              {notif.goatId && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-mono text-[10px] font-semibold">
                                  ID: {notif.goatId}
                                </span>
                              )}
                            </div>
                            <h5 className="font-bold text-sm text-stone-900 dark:text-stone-100">
                              {notif.title}
                            </h5>
                            <p className="text-xs text-stone-600 dark:text-stone-300 mt-1 leading-relaxed">
                              {notif.message}
                            </p>
                            {notif.details && (
                              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 font-mono">
                                ℹ️ {notif.details}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Dismiss button */}
                        <button
                          type="button"
                          onClick={() => onDismiss(notif.id)}
                          className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800 rounded-lg transition-colors shrink-0"
                          title="Acknowledge and dismiss"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Action footer */}
                      <div className="mt-3 pt-3 border-t border-stone-200/70 dark:border-stone-800 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>Action required</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => handleActionClick(notif)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 cursor-pointer"
                        >
                          <span>{getActionLabel(notif)}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* SECTION 2: UPCOMING REMINDERS (1-7 DAYS) */}
          {filteredUpcoming.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-3 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Upcoming Reminders &amp; Milestones</span>
                <span className="text-stone-400 font-normal">({filteredUpcoming.length})</span>
              </h4>

              <div className="space-y-3">
                {filteredUpcoming.map(notif => {
                  return (
                    <div
                      key={notif.id}
                      className="p-4 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/40 hover:bg-stone-100/50 dark:hover:bg-stone-800/70 transition-all"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="p-2.5 rounded-xl shrink-0 mt-0.5 bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300">
                            {getNotificationIcon(notif)}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300">
                                {notif.badge}
                              </span>
                              {notif.goatId && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300 font-mono text-[10px] font-semibold">
                                  ID: {notif.goatId}
                                </span>
                              )}
                            </div>
                            <h5 className="font-bold text-sm text-stone-900 dark:text-stone-100">
                              {notif.title}
                            </h5>
                            <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                              {notif.message}
                            </p>
                            {notif.details && (
                              <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 font-mono">
                                ℹ️ {notif.details}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Dismiss button */}
                        <button
                          type="button"
                          onClick={() => onDismiss(notif.id)}
                          className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800 rounded-lg transition-colors shrink-0"
                          title="Acknowledge and dismiss"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Action footer */}
                      <div className="mt-3 pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center justify-between">
                        <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 flex items-center gap-1 font-mono">
                          <Calendar className="w-3 h-3" />
                          <span>Due on {notif.date} (in {notif.daysDiff}d)</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => handleActionClick(notif)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 cursor-pointer"
                        >
                          <span>{getActionLabel(notif)}</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
