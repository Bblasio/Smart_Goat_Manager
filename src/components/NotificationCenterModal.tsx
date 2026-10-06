import React, { useState } from 'react';
import {
  Bell,
  X,
  Activity,
  Syringe,
  Calendar,
  CheckCircle2,
  Clock,
  ChevronRight,
  ShieldCheck,
  Check,
  Package,
  CheckSquare,
  Stethoscope,
  AlertTriangle,
  ArrowRight
} from 'lucide-react';
import { FarmNotification } from '../utils/notificationHelper';
import { AppView } from '../types';

export type NotificationCategoryFilter = 'all' | 'feed_supply' | 'tasks' | 'health_vet' | 'breeding_estimator';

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
  notifications,
  todayNotifications,
  upcomingNotifications,
  dismissedIds,
  onDismiss,
  onDismissAllToday,
  onNavigate,
}) => {
  const [activeFilter, setActiveFilter] = useState<NotificationCategoryFilter>('all');

  if (!isOpen) return null;

  // Filter out dismissed notifications
  const activeAll = notifications.filter(n => !dismissedIds.includes(n.id));
  const activeToday = todayNotifications.filter(n => !dismissedIds.includes(n.id));
  const activeUpcoming = upcomingNotifications.filter(n => !dismissedIds.includes(n.id));

  // Category counts
  const feedCount = activeAll.filter(n => n.category === 'feed_supply').length;
  const tasksCount = activeAll.filter(n => n.category === 'tasks').length;
  const healthCount = activeAll.filter(n => n.category === 'health_vet').length;
  const breedingCount = activeAll.filter(n => n.category === 'breeding_estimator').length;

  // Compute distinct alerting categories active today
  const activeCategoriesToday = new Set<string>();
  activeToday.forEach(n => activeCategoriesToday.add(n.category));
  const activeCategoriesCount = activeCategoriesToday.size;

  const filteredToday = (activeFilter === 'all'
    ? activeToday
    : activeToday.filter(n => n.category === activeFilter)
  ).slice().sort((a, b) => a.daysDiff - b.daysDiff);

  const filteredUpcoming = (activeFilter === 'all'
    ? activeUpcoming
    : activeUpcoming.filter(n => n.category === activeFilter)
  ).slice().sort((a, b) => a.daysDiff - b.daysDiff);

  const handleActionClick = (notif: FarmNotification) => {
    onClose();
    if (!onNavigate) return;
    if (notif.actionView) {
      onNavigate(notif.actionView, notif.actionSubTab);
    } else if (notif.category === 'feed_supply') {
      onNavigate('feed_supply', 'feeds');
    } else if (notif.category === 'tasks') {
      onNavigate('tasks');
    } else if (notif.category === 'health_vet') {
      onNavigate('health_vet', notif.type === 'vaccination' ? 'vaccinations' : 'treatments');
    } else if (notif.category === 'breeding_estimator') {
      onNavigate('breeding_estimator', 'pregnancy_kidding');
    }
  };

  const getCategoryTheme = (category: string) => {
    switch (category) {
      case 'feed_supply':
        return {
          pillBg: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-800',
          cardBg: 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/60',
          iconBg: 'bg-amber-600 text-white',
          label: 'Feed & Supply',
          Icon: Package,
        };
      case 'tasks':
        return {
          pillBg: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800',
          cardBg: 'bg-indigo-50/70 dark:bg-indigo-950/25 border-indigo-200 dark:border-indigo-900/60',
          iconBg: 'bg-indigo-600 text-white',
          label: 'Tasks & Schedules',
          Icon: CheckSquare,
        };
      case 'health_vet':
        return {
          pillBg: 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border-teal-300 dark:border-teal-800',
          cardBg: 'bg-teal-50/70 dark:bg-teal-950/25 border-teal-200 dark:border-teal-900/60',
          iconBg: 'bg-teal-600 text-white',
          label: 'Health & Vet',
          Icon: Stethoscope,
        };
      case 'breeding_estimator':
      default:
        return {
          pillBg: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border-rose-300 dark:border-rose-800',
          cardBg: 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200 dark:border-rose-900/60',
          iconBg: 'bg-rose-600 text-white',
          label: 'Breeding & Kidding',
          Icon: Activity,
        };
    }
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
        <div className="p-5 sm:p-6 border-b border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-850 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center relative shrink-0">
              <Bell className="w-5 h-5" />
              {activeCategoriesCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-xs animate-pulse">
                  {activeCategoriesCount}
                </span>
              )}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-base sm:text-lg text-stone-900 dark:text-white">
                  Farm Notification Centre
                </h3>
                {activeCategoriesCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    {activeCategoriesCount} {activeCategoriesCount === 1 ? 'Page Active' : 'Pages Active'}
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                Centralized alerts for Feed &amp; Supply, Tasks, Health &amp; Vet, and Breeding
              </p>
            </div>
          </div>

          <button
            type="button"
            id="btn-close-notification-modal"
            onClick={onClose}
            className="p-2 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-xl hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* All */}
            <button
              type="button"
              id="filter-notif-all"
              onClick={() => setActiveFilter('all')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeFilter === 'all'
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              All Alerts ({activeAll.length})
            </button>

            {/* Feed & Supply */}
            <button
              type="button"
              id="filter-notif-feed"
              onClick={() => setActiveFilter('feed_supply')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-all cursor-pointer ${
                activeFilter === 'feed_supply'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Feed &amp; Supply ({feedCount})</span>
            </button>

            {/* Tasks */}
            <button
              type="button"
              id="filter-notif-tasks"
              onClick={() => setActiveFilter('tasks')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-all cursor-pointer ${
                activeFilter === 'tasks'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Tasks ({tasksCount})</span>
            </button>

            {/* Health & Vet */}
            <button
              type="button"
              id="filter-notif-health"
              onClick={() => setActiveFilter('health_vet')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-all cursor-pointer ${
                activeFilter === 'health_vet'
                  ? 'bg-teal-600 text-white shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Health &amp; Vet ({healthCount})</span>
            </button>

            {/* Breeding */}
            <button
              type="button"
              id="filter-notif-breeding"
              onClick={() => setActiveFilter('breeding_estimator')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1 transition-all cursor-pointer ${
                activeFilter === 'breeding_estimator'
                  ? 'bg-rose-600 text-white shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Breeding ({breedingCount})</span>
            </button>
          </div>

          {activeToday.length > 0 && (
            <button
              type="button"
              id="btn-dismiss-all-today"
              onClick={onDismissAllToday}
              className="text-xs text-stone-500 hover:text-stone-700 dark:hover:text-stone-300 font-medium underline flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Acknowledge All</span>
            </button>
          )}
        </div>

        {/* Notifications Scrollable Content */}
        <div className="p-4 sm:p-6 max-h-[65vh] overflow-y-auto space-y-6">
          {/* SECTION 1: ACTIVE ALERTS & ACTIONS REQUIRED TODAY */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                <span>Active Alerts Requiring Action</span>
                <span className="text-stone-400 font-normal">({filteredToday.length})</span>
              </h4>
              <span className="text-[11px] text-stone-400 font-medium font-mono">
                {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>

            {filteredToday.length === 0 ? (
              <div className="p-6 rounded-2xl bg-stone-50 dark:bg-stone-850 border border-dashed border-stone-200 dark:border-stone-800 text-center space-y-1.5">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <p className="text-xs font-bold text-stone-700 dark:text-stone-300">
                  {activeFilter === 'all'
                    ? 'All farm operations are up-to-date!'
                    : `No active alerts in this section.`}
                </p>
                <p className="text-[11px] text-stone-500 max-w-sm mx-auto">
                  Feed stocks are sufficient, scheduled tasks are addressed, and health appointments are in order.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredToday.map(notif => {
                  const theme = getCategoryTheme(notif.category);
                  const Icon = theme.Icon;

                  return (
                    <div
                      key={notif.id}
                      className={`p-4 rounded-2xl border transition-all shadow-xs ${theme.cardBg}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${theme.iconBg} shadow-2xs`}>
                            <Icon className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            {/* Tags Bar */}
                            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                              {/* Category Tag */}
                              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${theme.pillBg}`}>
                                {theme.label}
                              </span>

                              {/* Specific Alert Badge */}
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/80 dark:bg-stone-900/80 text-stone-700 dark:text-stone-200 border border-stone-200 dark:border-stone-700">
                                {notif.badge}
                              </span>

                              {notif.goatId && (
                                <span className="px-1.5 py-0.5 rounded bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-mono text-[10px] font-semibold">
                                  Goat: {notif.goatId}
                                </span>
                              )}
                            </div>

                            <h5 className="font-bold text-sm text-stone-900 dark:text-stone-100 leading-snug">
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
                          className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 hover:bg-stone-200/60 dark:hover:bg-stone-800 rounded-lg transition-colors shrink-0 cursor-pointer"
                          title="Acknowledge and dismiss"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Action footer: Intended Action */}
                      <div className="mt-3.5 pt-3 border-t border-stone-200/80 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>Action required</span>
                        </span>

                        <button
                          type="button"
                          onClick={() => handleActionClick(notif)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl bg-[#0F6E56] hover:bg-[#085041] text-white shadow-2xs transition-colors cursor-pointer"
                        >
                          <span>{notif.actionLabel || 'Take Intended Action'}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* SECTION 2: UPCOMING REMINDERS (1-3 DAYS) */}
          {filteredUpcoming.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-3 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Upcoming Reminders (Next 3 Days)</span>
                <span className="text-stone-400 font-normal">({filteredUpcoming.length})</span>
              </h4>

              <div className="space-y-2.5">
                {filteredUpcoming.map(notif => {
                  const theme = getCategoryTheme(notif.category);
                  const Icon = theme.Icon;

                  return (
                    <div
                      key={notif.id}
                      className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-800 flex items-start justify-between gap-3 hover:border-stone-300 dark:hover:border-stone-700 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={`p-2 rounded-lg shrink-0 ${theme.iconBg} text-white`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-300 font-mono">
                              {notif.date}
                            </span>
                            <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                              Due in {notif.daysDiff} day{notif.daysDiff > 1 ? 's' : ''}
                            </span>
                          </div>
                          <h6 className="font-semibold text-xs text-stone-900 dark:text-stone-100 truncate">
                            {notif.title}
                          </h6>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 line-clamp-1">
                            {notif.message}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleActionClick(notif)}
                        className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 hover:underline shrink-0 self-center font-bold cursor-pointer"
                      >
                        <span>{notif.actionLabel || 'Inspect'}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="p-4 border-t border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-850 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Reminders synchronized across Feed, Tasks, Health &amp; Breeding</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 bg-stone-200 dark:bg-stone-700 hover:bg-stone-300 dark:hover:bg-stone-600 text-stone-800 dark:text-stone-200 rounded-xl font-bold text-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
