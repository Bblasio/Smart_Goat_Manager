import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import { FarmActivity, AppView } from '../types';
import { Pagination } from '../components/Pagination';
import {
  Activity,
  Users,
  ShieldCheck,
  ShieldAlert,
  CheckSquare,
  Stethoscope,
  Package,
  HeartPulse,
  Baby,
  Clock,
  Search,
  RefreshCw,
  Trash2,
  Download,
  Plus,
  X,
  Send,
  User,
  CheckCircle2,
  FileText
} from 'lucide-react';

interface ActivityLogsViewProps {
  onNavigate?: (view: AppView, subTab?: string) => void;
}

export const ActivityLogsView: React.FC<ActivityLogsViewProps> = () => {
  const {
    farmName,
    activities,
    logActivity,
    deleteActivity,
    refreshFromFirebase,
    activeRole,
    activeStaffUser,
    user,
    workers,
  } = useFarm();

  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();
  const { confirmDelete } = useConfirmDialog();

  const isAdmin =
    (activeRole === 'Owner' || (activeRole as string) === 'Admin') &&
    (!activeStaffUser || activeStaffUser.role === 'Owner' || (activeStaffUser.role as any) === 'Admin');

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [actionTypeFilter, setActionTypeFilter] = useState<'all' | 'completed' | 'reported'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7days' | '30days'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  // Helper to accurately distinguish Completed Actions vs Reported Actions
  const getActivityActionType = (item: FarmActivity): 'completed' | 'reported' => {
    if (item.action_type) return item.action_type;
    const act = (item.action || '').toLowerCase();
    const det = (item.details || '').toLowerCase();
    const cat = item.category || '';

    if (
      act.startsWith('completed') ||
      act.startsWith('finished') ||
      act.startsWith('marked done') ||
      det.includes('completed the task') ||
      act.includes('completed the task') ||
      (cat === 'Task' && !act.startsWith('scheduled') && !act.startsWith('reopened') && !act.startsWith('deleted'))
    ) {
      return 'completed';
    }
    return 'reported';
  };

  // New Log Modal
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [logAction, setLogAction] = useState('');
  const [logCategory, setLogCategory] = useState<FarmActivity['category']>('General');
  const [logDetails, setLogDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, actionTypeFilter, categoryFilter, userFilter, dateFilter]);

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
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Recent';
    }
  };

  const getCategoryIcon = (cat: FarmActivity['category']) => {
    switch (cat) {
      case 'Quarantine':
        return <ShieldAlert className="w-4 h-4 text-rose-500" />;
      case 'Task':
        return <CheckSquare className="w-4 h-4 text-emerald-500" />;
      case 'Health':
        return <Stethoscope className="w-4 h-4 text-teal-600" />;
      case 'Feed':
        return <Package className="w-4 h-4 text-amber-500" />;
      case 'Mortality':
        return <HeartPulse className="w-4 h-4 text-rose-600" />;
      case 'Breeding':
        return <Baby className="w-4 h-4 text-emerald-600" />;
      default:
        return <Activity className="w-4 h-4 text-stone-500" />;
    }
  };

  const getCategoryBadgeClass = (cat: FarmActivity['category']) => {
    switch (cat) {
      case 'Quarantine':
        return 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900';
      case 'Task':
        return 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900';
      case 'Health':
        return 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-900';
      case 'Feed':
        return 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-900';
      case 'Mortality':
        return 'bg-rose-100 dark:bg-rose-900/40 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800';
      case 'Breeding':
        return 'bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800';
      default:
        return 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border-stone-200 dark:border-stone-700';
    }
  };

  // Distinct staff and team members from activities & workers
  const distinctUsers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; role: string }>();

    // Current farm owner
    const ownerName = user?.owner_name || 'Farm Owner / Admin';
    map.set(ownerName.toLowerCase(), {
      id: 'owner',
      name: ownerName,
      role: 'Owner',
    });

    // Workers registered
    workers.forEach(w => {
      if (w.full_name) {
        map.set(w.full_name.toLowerCase(), {
          id: w.id,
          name: w.full_name,
          role: w.role || 'Staff',
        });
      }
    });

    // Logged activity users
    activities.forEach(a => {
      const name = (a.user_name || '').trim();
      if (name && !map.has(name.toLowerCase())) {
        map.set(name.toLowerCase(), {
          id: a.user_id || name,
          name,
          role: a.user_role || 'Staff',
        });
      }
    });

    return Array.from(map.values());
  }, [activities, workers, user]);

  // Filtered Activities (strictly deduplicated)
  const filteredActivities = useMemo(() => {
    const now = Date.now();
    const seenIds = new Set<string>();
    const seenSignatures = new Set<string>();
    const uniqueList: FarmActivity[] = [];

    const sorted = [...activities].sort(
      (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
    );

    for (const item of sorted) {
      if (!item) continue;
      const id = String(item.id || '');
      const actionText = String(item.action || '').trim().toLowerCase();
      const timeStr = String(item.timestamp || '').slice(0, 16);
      const userStr = String(item.user_name || '').trim().toLowerCase();
      const sig = `${actionText}::${timeStr}::${userStr}`;

      if (seenIds.has(id) || seenSignatures.has(sig)) continue;
      seenIds.add(id);
      seenSignatures.add(sig);
      uniqueList.push(item);
    }

    return uniqueList.filter(item => {
      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchAction = (item.action || '').toLowerCase().includes(q);
        const matchDetails = (item.details || '').toLowerCase().includes(q);
        const matchUser = (item.user_name || '').toLowerCase().includes(q);
        const matchCategory = (item.category || '').toLowerCase().includes(q);
        if (!matchAction && !matchDetails && !matchUser && !matchCategory) {
          return false;
        }
      }

      // Action Type Filter (Completed Action vs Reported Action)
      if (actionTypeFilter !== 'all') {
        const itemType = getActivityActionType(item);
        if (itemType !== actionTypeFilter) {
          return false;
        }
      }

      // Category Filter
      if (categoryFilter !== 'All' && item.category !== categoryFilter) {
        return false;
      }

      // User Filter
      if (userFilter !== 'all') {
        const itemUser = (item.user_name || '').trim().toLowerCase();
        if (itemUser !== userFilter.toLowerCase()) {
          return false;
        }
      }

      // Date Filter
      if (dateFilter !== 'all') {
        const itemTime = new Date(item.timestamp || 0).getTime();
        if (dateFilter === 'today') {
          const todayStart = new Date().setHours(0, 0, 0, 0);
          if (itemTime < todayStart) return false;
        } else if (dateFilter === '7days') {
          const sevenDaysAgo = now - 7 * 24 * 3600 * 1000;
          if (itemTime < sevenDaysAgo) return false;
        } else if (dateFilter === '30days') {
          const thirtyDaysAgo = now - 30 * 24 * 3600 * 1000;
          if (itemTime < thirtyDaysAgo) return false;
        }
      }

      return true;
    });
  }, [activities, searchQuery, actionTypeFilter, categoryFilter, userFilter, dateFilter]);

  // Pagination calculation
  const totalItems = filteredActivities.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedActivities = filteredActivities.slice(startIndex, startIndex + pageSize);

  // Statistics
  const completedActionsCount = useMemo(() => {
    return activities.filter(a => getActivityActionType(a) === 'completed').length;
  }, [activities]);

  const reportedActionsCount = useMemo(() => {
    return activities.filter(a => getActivityActionType(a) === 'reported').length;
  }, [activities]);

  const todayCount = useMemo(() => {
    const todayStart = new Date().setHours(0, 0, 0, 0);
    return activities.filter(a => new Date(a.timestamp || 0).getTime() >= todayStart).length;
  }, [activities]);

  const healthSecurityCount = useMemo(() => {
    return activities.filter(a => a.category === 'Health' || a.category === 'Quarantine' || a.category === 'Mortality').length;
  }, [activities]);

  // Handlers
  const handleRefresh = async () => {
    if (isRefreshing) return;
    try {
      setIsRefreshing(true);
      const res = await refreshFromFirebase();
      showToast(res.message || 'Activity logs refreshed', res.success ? 'success' : 'info');
    } catch {
      showToast('Activity logs refreshed', 'info');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCreateLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logAction.trim()) {
      showToast('Please provide an action description', 'error');
      return;
    }

    try {
      setIsSubmitting(true);
      await runWithLoading(
        async () => {
          await logActivity(logAction.trim(), logCategory, logDetails.trim() || undefined);
        },
        'Saving Activity Entry...',
        'Recording entry into official system activity ledger'
      );

      showToast('Activity logged successfully', 'success');
      setLogAction('');
      setLogDetails('');
      setLogCategory('General');
      setIsLogModalOpen(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to save log entry', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAdmin) {
      showToast('Only administrator accounts can remove audit records', 'error');
      return;
    }

    confirmDelete({
      title: 'Delete Activity Record?',
      itemName: 'System Audit Record',
      message: 'Are you sure you want to delete this log entry? This action cannot be undone.',
      confirmText: 'Delete',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          await runWithLoading(
            () => deleteActivity(id),
            'Removing Log Entry...',
            'Updating system audit ledger'
          );
          showToast('Log entry deleted', 'success');
        } catch (err: any) {
          showToast(err.message || 'Failed to delete log entry', 'error');
        }
      },
    });
  };

  const handleClearAll = () => {
    if (!isAdmin) {
      showToast('Only administrator accounts can clear audit records', 'error');
      return;
    }

    confirmDelete({
      title: 'Clear All Activity Records?',
      itemName: 'All Audit Logs',
      message: 'Are you sure you want to clear the entire activity log history? All recorded actions will be permanently removed.',
      confirmText: 'Clear All',
      cancelText: 'Cancel',
      onConfirm: async () => {
        try {
          await runWithLoading(
            async () => {
              const ids = activities.map(a => a.id);
              for (const id of ids) {
                await deleteActivity(id);
              }
            },
            'Clearing Audit Records...',
            'Purging system activity history'
          );
          showToast('All activity records cleared', 'success');
        } catch (err: any) {
          showToast(err.message || 'Failed to clear records', 'error');
        }
      },
    });
  };

  const handleExportCSV = () => {
    if (filteredActivities.length === 0) {
      showToast('No activity records available to export', 'info');
      return;
    }

    const headers = ['Timestamp', 'Category', 'User Name', 'Role', 'Action', 'Details'];
    const rows = filteredActivities.map(a => [
      `"${a.timestamp || ''}"`,
      `"${a.category || 'General'}"`,
      `"${(a.user_name || '').replace(/"/g, '""')}"`,
      `"${a.user_role || 'Staff'}"`,
      `"${(a.action || '').replace(/"/g, '""')}"`,
      `"${(a.details || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${farmName || 'Lula_Farm'}_Activity_Logs_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Activity logs exported to CSV', 'success');
  };

  return (
    <div className="w-full px-3.5 sm:px-5 lg:px-6 py-4 sm:py-6 space-y-5">
      {/* ------------------------------------------------------------- */}
      {/* 1. TOP HEADER & ADMINISTRATIVE BADGE                          */}
      {/* ------------------------------------------------------------- */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-emerald-200/80 dark:border-emerald-800/60">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#04342C] text-[#E7F4EE] flex items-center justify-center shrink-0 shadow-xs border border-[#085041]">
            <Activity className="w-6 h-6 text-[#5DCAA5]" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-stone-100 tracking-tight">
                Activity Logs
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-[#0F6E56] dark:text-[#5DCAA5] border border-emerald-300 dark:border-emerald-800">
                <ShieldCheck className="w-3 h-3" />
                <span>Admin Access Only</span>
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              System audit ledger, livestock operations, health updates, and farm chores for {farmName || 'Lula Farm'}.
            </p>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shadow-2xs cursor-pointer"
            title="Refresh logs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-stone-850 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shadow-2xs cursor-pointer"
            title="Export CSV"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setIsLogModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Activity</span>
          </button>

          {isAdmin && activities.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors cursor-pointer"
              title="Clear all activity logs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear All</span>
            </button>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 2. STATS OVERVIEW CARDS                                       */}
      {/* ------------------------------------------------------------- */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Total Audit Logs</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
            {activities.length}
          </div>
          <span className="text-[10px] text-stone-400">Recorded system actions</span>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Today&apos;s Actions</span>
            <Clock className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
            {todayCount}
          </div>
          <span className="text-[10px] text-stone-400">Events logged today</span>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Team Members</span>
            <Users className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
            {distinctUsers.length}
          </div>
          <span className="text-[10px] text-stone-400">Active personnel tracked</span>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Health &amp; Security</span>
            <ShieldAlert className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
            {healthSecurityCount}
          </div>
          <span className="text-[10px] text-stone-400">Clinical &amp; quarantine events</span>
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 3. SEARCH & FILTERS BAR                                       */}
      {/* ------------------------------------------------------------- */}
      <div className="space-y-4">
        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search logs by action, animal tag, user name, or keyword..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            {/* Filters */}
            <div className="flex items-center gap-2 flex-wrap">
              {/* User filter */}
              <select
                value={userFilter}
                onChange={e => setUserFilter(e.target.value)}
                className="px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">All Personnel</option>
                {distinctUsers.map(u => (
                  <option key={u.id} value={u.name}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>

              {/* Date range filter */}
              <select
                value={dateFilter}
                onChange={e => setDateFilter(e.target.value as any)}
                className="px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">All Time</option>
                <option value="today">Today</option>
                <option value="7days">Last 7 Days</option>
                <option value="30days">Last 30 Days</option>
              </select>
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {['All', 'Task', 'Health', 'Feed', 'Breeding', 'Quarantine', 'Mortality', 'General'].map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1 rounded-xl font-semibold transition-colors shrink-0 cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-[#0F6E56] text-white shadow-2xs'
                    : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-750'
                }`}
              >
                {cat === 'All' ? 'All Categories' : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Activity Logs Table / List */}
        <div className="bg-white dark:bg-[#131F1A] rounded-2xl border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs overflow-hidden">
          {paginatedActivities.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Activity className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
              <h4 className="text-sm font-bold text-stone-700 dark:text-stone-300">No activity logs found</h4>
              <p className="text-xs text-stone-400">
                {searchQuery || categoryFilter !== 'All' || userFilter !== 'all' || dateFilter !== 'all'
                  ? 'Try adjusting your search query or filters'
                  : 'Recorded operations will automatically appear here'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {paginatedActivities.map(item => (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 hover:bg-emerald-50/45 dark:hover:bg-emerald-950/30 transition-colors flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="mt-0.5 w-9 h-9 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/50 flex items-center justify-center shrink-0 border border-emerald-200/70 dark:border-emerald-800/50">
                      {getCategoryIcon(item.category)}
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${getCategoryBadgeClass(item.category)}`}>
                          {item.category || 'General'}
                        </span>
                        <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 flex items-center gap-1">
                          <User className="w-3 h-3 text-stone-400" />
                          <span>{item.user_name || 'System Operator'}</span>
                          <span className="text-[10px] text-stone-400">({item.user_role || 'Staff'})</span>
                        </span>
                        <span className="text-[11px] text-stone-400 font-mono">
                          • {formatTime(item.timestamp)}
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 tracking-tight">
                        {item.action}
                      </p>

                      {item.details && (
                        <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed font-sans">
                          {item.details.startsWith('Marked done by')
                            ? `${item.user_name || 'Staff'} completed the task`
                            : item.details}
                        </p>
                      )}
                    </div>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={e => handleDeleteItem(item.id, e)}
                      className="text-stone-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0"
                      title="Delete log entry (Admin)"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="p-4 border-t border-stone-100 dark:border-stone-800">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalRecords={totalItems}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                itemName="logs"
              />
            </div>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. LOG ACTIVITY MODAL                                         */}
      {/* ------------------------------------------------------------- */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="relative w-full max-w-lg bg-white dark:bg-[#131F1A] border border-emerald-200/90 dark:border-emerald-800/60 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                    Log Activity
                  </h3>
                  <span className="text-[11px] text-stone-500 dark:text-stone-400">
                    Record operational chore or administrative event
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsLogModalOpen(false)}
                className="p-1.5 text-stone-400 hover:text-stone-600 dark:hover:text-stone-200 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLog} className="space-y-3.5">
              <div>
                <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block mb-1">
                  Category
                </label>
                <select
                  value={logCategory}
                  onChange={e => setLogCategory(e.target.value as any)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="General">General Operation</option>
                  <option value="Task">Daily Chore / Task</option>
                  <option value="Health">Veterinary &amp; Health</option>
                  <option value="Feed">Feed &amp; Inventory</option>
                  <option value="Breeding">Breeding &amp; Kidding</option>
                  <option value="Quarantine">Quarantine &amp; Biosecurity</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block mb-1">
                  Action Title *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Completed evening herd count and pen inspection"
                  value={logAction}
                  onChange={e => setLogAction(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block mb-1">
                  Details
                </label>
                <textarea
                  rows={3}
                  placeholder="Enter details or observations..."
                  value={logDetails}
                  onChange={e => setLogDetails(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setIsLogModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Saving...' : 'Save Log Entry'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
