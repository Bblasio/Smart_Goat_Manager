import React, { useState, useEffect, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { FarmActivity } from '../types';
import {
  Activity,
  ShieldAlert,
  CheckSquare,
  Stethoscope,
  Package,
  HeartPulse,
  Baby,
  Clock,
  Plus,
  Send,
  X,
  Trash2,
  RefreshCw,
  ChevronDown,
  AlertTriangle,
} from 'lucide-react';

interface RecentActivitiesSectionProps {
  maxItems?: number;
  title?: string;
  allowManualLog?: boolean;
}

export const RecentActivitiesSection: React.FC<RecentActivitiesSectionProps> = ({
  maxItems = 5,
  title = 'Recent Team Activities',
  allowManualLog = true,
}) => {
  const { activities, logActivity, deleteActivity, refreshFromFirebase, activeRole, activeStaffUser, user } = useFarm();
  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { confirmDelete } = useConfirmDialog();

  // STRICT AUDIT INTEGRITY: Only Admin / Owner dashboard has delete capability.
  // Managers and Staff must NEVER have delete capability for auditing integrity.
  const isAdmin =
    (activeRole === 'Owner' || (activeRole as string) === 'Admin') &&
    (!activeStaffUser || activeStaffUser.role === 'Owner' || (activeStaffUser.role as any) === 'Admin');
  const canDelete = Boolean(isAdmin);

  const SYSTEM_MAX_ACTIVITIES = 20;
  const [visibleCount, setVisibleCount] = useState<number>(5);

  const [filter, setFilter] = useState<'All' | 'Mine' | 'Task' | 'Health' | 'Feed' | 'Quarantine'>('All');
  const [selectedUser, setSelectedUser] = useState<string>('all');

  useEffect(() => {
    setVisibleCount(5);
  }, [filter, selectedUser]);
  const [showLogModal, setShowLogModal] = useState<boolean>(false);
  const [showClearConfirm, setShowClearConfirm] = useState<boolean>(false);
  const [actionText, setActionText] = useState<string>('');
  const [category, setCategory] = useState<FarmActivity['category']>('General');
  const [detailsText, setDetailsText] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Format relative timestamp
  const formatTime = (isoString?: string): string => {
    if (!isoString) return 'Recent';
    try {
      const date = new Date(isoString);
      const diffMs = Date.now() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return 'Recent';
    }
  };

  const getCategoryIcon = (cat: FarmActivity['category']) => {
    switch (cat) {
      case 'Quarantine':
        return <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />;
      case 'Task':
        return <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />;
      case 'Health':
        return <Stethoscope className="w-3.5 h-3.5 text-blue-500" />;
      case 'Feed':
        return <Package className="w-3.5 h-3.5 text-amber-500" />;
      case 'Mortality':
        return <HeartPulse className="w-3.5 h-3.5 text-rose-600" />;
      case 'Breeding':
        return <Baby className="w-3.5 h-3.5 text-purple-500" />;
      default:
        return <Activity className="w-3.5 h-3.5 text-stone-500" />;
    }
  };

  // Helper to determine if an activity was performed by the currently active user
  const isCurrentUserActivity = (act: FarmActivity): boolean => {
    const actName = (act.user_name || '').trim();
    if (actName.toLowerCase() === 'you') return true;

    // 1. Direct user_id match
    if (act.user_id) {
      if (activeStaffUser?.id && act.user_id === activeStaffUser.id) return true;
      if (activeRole === 'Owner' && (act.user_id === user?.uid || act.user_id === 'owner')) return true;
    }

    // 2. Logged-in Staff user match
    if (activeStaffUser) {
      const staffFullName = (activeStaffUser.full_name || '').toLowerCase().trim();
      const staffUsername = (activeStaffUser.username || '').toLowerCase().trim();
      const lowerActName = actName.toLowerCase();

      if (staffFullName && lowerActName === staffFullName) return true;
      if (staffUsername && lowerActName === staffUsername) return true;
      if (activeRole === 'Staff' && lowerActName === 'farm staff') return true;
    }

    // 3. Logged-in Owner match
    if (activeRole === 'Owner') {
      const ownerName = (user?.owner_name || '').toLowerCase().trim();
      const lowerActName = actName.toLowerCase();

      if (ownerName && lowerActName === ownerName) return true;
      if (lowerActName === 'farm owner') return true;
      // In single-account mode, any activity logged under Owner role was performed by the owner
      if (act.user_role === 'Owner') return true;
    }

    // 4. Logged-in Vet match
    if (activeRole === 'Vet') {
      const vetName = (activeStaffUser?.full_name || '').toLowerCase().trim();
      const lowerActName = actName.toLowerCase();

      if (vetName && lowerActName === vetName) return true;
      if (lowerActName.includes('vet')) return true;
      if (act.user_role === 'Vet') return true;
    }

    return false;
  };

  const distinctUsers = React.useMemo(() => {
    const map = new Map<string, { name: string }>();
    activities.forEach(a => {
      const name = (a.user_name || '').trim();
      if (name && !map.has(name)) {
        map.set(name, { name });
      }
    });
    return Array.from(map.values());
  }, [activities]);

  const allFilteredActivities = useMemo(() => {
    return [...activities]
      .sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime())
      .filter(a => {
        if (selectedUser !== 'all' && (a.user_name || '').trim() !== selectedUser) return false;
        if (filter === 'All') return true;
        if (filter === 'Mine') return isCurrentUserActivity(a);
        return a.category === filter;
      })
      .slice(0, SYSTEM_MAX_ACTIVITIES);
  }, [activities, selectedUser, filter, activeStaffUser, activeRole, user]);

  const displayedActivities = useMemo(() => {
    return allFilteredActivities.slice(0, visibleCount);
  }, [allFilteredActivities, visibleCount]);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    try {
      setIsRefreshing(true);
      const res = await refreshFromFirebase();
      showToast(res.message || 'Activities refreshed', res.success ? 'success' : 'info');
    } catch {
      showToast('Activities refreshed from local state', 'info');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDeleteActivity = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    confirmDelete({
      title: 'Delete Record?',
      itemName: 'Activity Audit Log Entry',
      message: 'Are you sure you want to delete this record? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          await runWithLoading(
            () => deleteActivity(id),
            'Deleting Activity Record...',
            'Removing activity record from team log'
          );
          showToast('Activity record removed', 'success');
        } catch (err: any) {
          showToast(err.message || 'Failed to remove activity', 'error');
        }
      },
    });
  };

  const handleClearAllActivities = async () => {
    setShowClearConfirm(false);
    try {
      await runWithLoading(
        async () => {
          const ids = activities.map(a => a.id);
          for (const id of ids) {
            await deleteActivity(id);
          }
        },
        'Clearing All Activities...',
        'Removing team activities from audit log'
      );
      showToast('All activity records cleared', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to clear activities', 'error');
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionText.trim()) return;

    try {
      setIsSubmitting(true);
      await logActivity(actionText.trim(), category, detailsText.trim() || undefined);
      showToast('Activity successfully logged to team feed!', 'success');
      setActionText('');
      setDetailsText('');
      setShowLogModal(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to record activity', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-5 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs flex flex-col justify-between">
      <div>
        {/* Section Header */}
        <div className="flex items-center justify-between gap-2 mb-3.5 flex-wrap">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-sm font-bold text-[#0F241D] dark:text-white">
              {title}
            </h3>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {distinctUsers.length > 1 && (
              <select
                value={selectedUser}
                onChange={e => setSelectedUser(e.target.value)}
                className="text-xs px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 font-medium focus:outline-none cursor-pointer"
              >
                <option value="all">All Team Members</option>
                {distinctUsers.map(u => (
                  <option key={u.name} value={u.name}>
                    {u.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={handleRefresh}
              title="Refresh activities"
              disabled={isRefreshing}
              className="w-7 h-7 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 flex items-center justify-center transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-emerald-600' : ''}`} />
            </button>
            {allowManualLog && (
              <button
                type="button"
                onClick={() => setShowLogModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer shadow-2xs"
              >
                <Plus className="w-3 h-3" />
                <span>Log Action</span>
              </button>
            )}
            {canDelete && activities.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold transition-colors cursor-pointer"
                title="Clear all activity audit entries"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear All</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 mb-3 flex-wrap">
          {([
            { key: 'All', label: 'All Activities' },
            { key: 'Mine', label: 'My Actions' },
            { key: 'Task', label: 'Tasks' },
            { key: 'Health', label: 'Health' },
            { key: 'Feed', label: 'Feeding' },
            { key: 'Quarantine', label: 'Quarantine' },
          ] as const).map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                filter === tab.key
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-900/60'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Activity Feed List */}
        {displayedActivities.length > 0 ? (
          <div className="space-y-2.5">
            {displayedActivities.map(act => {
              const isMe = isCurrentUserActivity(act);
              const displayName = isMe ? 'You' : (act.user_name || 'Farm User');

              return (
                <div
                  key={act.id}
                  className="p-3 rounded-xl bg-emerald-50/35 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/50 flex items-start gap-3 text-xs group transition-colors"
                >
                  <div className="w-7 h-7 rounded-lg bg-emerald-100/80 dark:bg-emerald-950/80 flex items-center justify-center shrink-0 mt-0.5">
                    {getCategoryIcon(act.category)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span className={`font-bold text-xs truncate ${isMe ? 'text-emerald-700 dark:text-emerald-400' : 'text-stone-900 dark:text-white'}`}>
                          {displayName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] text-stone-500 dark:text-stone-400 font-medium font-mono">
                          {formatTime(act.timestamp)}
                        </span>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={(e) => handleDeleteActivity(act.id, e)}
                            title="Delete activity record from feed (Admin)"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200/80 dark:border-rose-900/60 transition-all cursor-pointer shadow-2xs group/del"
                          >
                            <Trash2 className="w-3 h-3 text-rose-500 group-hover/del:scale-110 transition-transform" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-stone-700 dark:text-stone-300 font-medium mt-0.5 break-words">
                      {act.action}
                    </p>
                    {act.details && (
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5 break-words">
                        {act.details}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Show More / Show Less Button */}
            {allFilteredActivities.length > 5 && (
              <div className="pt-2 flex justify-center">
                {visibleCount < allFilteredActivities.length ? (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(prev => Math.min(prev + 5, allFilteredActivities.length))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer shadow-2xs"
                  >
                    <span>Show More</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setVisibleCount(5)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer shadow-2xs"
                  >
                    <span>Show Less</span>
                    <ChevronDown className="w-3.5 h-3.5 rotate-180 transition-transform" />
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/80 dark:border-stone-800 text-center">
            <Clock className="w-7 h-7 text-stone-400 mx-auto mb-1.5" />
            <p className="text-xs font-bold text-stone-700 dark:text-stone-300">
              No recent activities recorded yet
            </p>
            <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
              Actions taken by team members (tasks checked off, livestock quarantined, feeding logged) will appear here in real time.
            </p>
          </div>
        )}
      </div>

      {/* Manual Activity Log Modal */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            className="w-full max-w-md bg-white dark:bg-stone-900 rounded-3xl shadow-2xl border border-stone-200 dark:border-stone-800 overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-5 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Activity className="w-5 h-5 text-white" />
                <div>
                  <h3 className="text-base font-bold text-white">Log Team Activity</h3>
                  <p className="text-xs text-white/80">Record an operational chore or shift update</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLogModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleManualSubmit} className="p-5 space-y-3.5 text-stone-900 dark:text-white">
              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1">
                  Category *
                </label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-hidden"
                >
                  <option value="General">General Chore / Observation</option>
                  <option value="Task">Task Completion</option>
                  <option value="Quarantine">Quarantine &amp; Biosecurity</option>
                  <option value="Health">Health &amp; Treatment</option>
                  <option value="Feed">Feeding &amp; Inventory</option>
                  <option value="Breeding">Breeding &amp; Kidding</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1">
                  Action Performed *
                </label>
                <input
                  type="text"
                  required
                  value={actionText}
                  onChange={e => setActionText(e.target.value)}
                  placeholder="e.g. Cleaned water troughs in Paddock B"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-medium focus:ring-2 focus:ring-emerald-500 outline-hidden placeholder:text-stone-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 uppercase tracking-wider mb-1">
                  Additional Details
                </label>
                <textarea
                  rows={2}
                  value={detailsText}
                  onChange={e => setDetailsText(e.target.value)}
                  placeholder="Optional notes, pen numbers, quantities..."
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs focus:ring-2 focus:ring-emerald-500 outline-hidden placeholder:text-stone-400"
                />
              </div>

              <div className="pt-2 border-t border-stone-200 dark:border-stone-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="px-3.5 py-2 rounded-xl text-stone-600 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Post Activity</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clear All Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm bg-white dark:bg-stone-900 rounded-2xl p-5 shadow-2xl border border-stone-200 dark:border-stone-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-bold text-stone-900 dark:text-white">
                  Clear All Activities?
                </h4>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  This will permanently delete all {activities.length} activity audit entries from the team feed.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-3.5 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAllActivities}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors shadow-xs"
              >
                Yes, Clear All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
