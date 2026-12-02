import React, { useState, useMemo, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useToast } from '../context/ToastContext';
import { useActionLoading } from '../context/ActionLoadingContext';
import { FarmActivity, AppView } from '../types';
import { Pagination } from '../components/Pagination';
import {
  Activity,
  Users,
  ShieldAlert,
  Clock,
  Search,
  RefreshCw,
  Download,
  Plus,
  X,
  Send,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { exportBrandedSectionPDF } from '../utils/pdfExport';
import { downloadBrandedExcel } from '../utils/excelExport';
import { OwnerExportMenu } from '../components/OwnerExportMenu';

interface ActivityLogsViewProps {
  onNavigate?: (view: AppView, subTab?: string) => void;
}

export const ActivityLogsView: React.FC<ActivityLogsViewProps> = () => {
  const {
    farmName,
    activities,
    logActivity,
    refreshFromFirebase,
    user,
    workers,
    activeRole,
  } = useFarm();
  const isOwner = activeRole === 'Owner';

  const { showToast } = useToast();
  const { runWithLoading } = useActionLoading();

  // Filters state (no category filter pills per audit table spec)
  const [searchQuery, setSearchQuery] = useState('');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7days' | '30days'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number | 'all'>(25);
  const [expandedMobileIds, setExpandedMobileIds] = useState<Record<string, boolean>>({});

  // New Log Modal
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [logAction, setLogAction] = useState('');
  const [logModule, setLogModule] = useState<FarmActivity['category']>('General');
  const [logDetails, setLogDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, userFilter, dateFilter]);

  const toggleMobileExpand = (id: string) => {
    setExpandedMobileIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // Format date & time cleanly (e.g. "Today, 23:12", "Yesterday, 14:05", "Nov 13, 09:30")
  const formatDateTime = (isoString?: string): string => {
    if (!isoString) return 'Recent';
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return 'Recent';

      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const yesterdayStart = todayStart - 24 * 60 * 60 * 1000;
      const itemStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

      const timePart = date.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });

      if (itemStart === todayStart) return `Today, ${timePart}`;
      if (itemStart === yesterdayStart) return `Yesterday, ${timePart}`;

      const datePart = date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
      return `${datePart}, ${timePart}`;
    } catch {
      return 'Recent';
    }
  };

  // Extract 2-character initials for circular staff avatar
  const getInitials = (name?: string): string => {
    const clean = (name || 'SO').trim();
    if (!clean) return 'SO';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  };

  // Extract crisp action label & tone matching audit table screenshot
  const getActionMeta = (item: FarmActivity): { label: string; toneClass: string } => {
    const raw = `${item.action || ''} ${item.details || ''}`.toLowerCase();

    if (
      raw.includes('login failed') ||
      raw.includes('failed login') ||
      raw.includes('authentication failed')
    ) {
      return { label: 'Login Failed', toneClass: 'text-rose-700 dark:text-rose-400 italic font-bold' };
    }
    if (raw.includes('signed in') || raw.includes('logged in') || raw.includes('login')) {
      return { label: 'Login', toneClass: 'text-stone-500 dark:text-stone-400 italic font-medium' };
    }
    if (raw.includes('sold') || raw.includes('sale')) {
      return { label: 'Sale', toneClass: 'text-black dark:text-white italic font-bold' };
    }
    if (raw.includes('quarantin') || raw.includes('isolat')) {
      return { label: 'Quarantined', toneClass: 'text-amber-700 dark:text-amber-400 italic font-bold' };
    }
    if (raw.includes('reported') || raw.includes('flagged') || raw.includes('sick') || raw.includes('mortality') || raw.includes('deceased')) {
      return { label: 'Reported', toneClass: 'text-rose-700 dark:text-rose-400 italic font-bold' };
    }
    if (raw.includes('completed') || raw.includes('finished') || raw.includes('marked done') || raw.includes('cleared') || raw.includes('discharged') || raw.includes('recovered') || item.action_type === 'completed') {
      return { label: 'Completed', toneClass: 'text-black dark:text-white italic font-bold' };
    }
    if (raw.includes('added') || raw.includes('created') || raw.includes('registered') || raw.includes('recorded') || raw.includes('logged')) {
      return { label: 'Recorded', toneClass: 'text-black dark:text-white italic font-semibold' };
    }
    if (raw.includes('updated') || raw.includes('edited') || raw.includes('examined') || raw.includes('treated') || raw.includes('marked')) {
      return { label: 'Updated', toneClass: 'text-stone-600 dark:text-stone-300 italic font-medium' };
    }
    if (raw.includes('vaccinated') || raw.includes('administered')) {
      return { label: 'Administered', toneClass: 'text-black dark:text-white italic font-semibold' };
    }
    if (raw.includes('deleted') || raw.includes('removed')) {
      return { label: 'Removed', toneClass: 'text-rose-600 dark:text-rose-400 italic font-medium' };
    }

    const firstWord = (item.action || 'Logged').trim().split(/\s+/)[0] || 'Logged';
    return {
      label: firstWord.replace(/[^a-zA-Z0-9-]/g, '') || 'Logged',
      toneClass: 'text-stone-600 dark:text-stone-300 italic font-medium',
    };
  };

  // Map internal record to clean Module name
  const getModuleName = (item: FarmActivity): string => {
    const raw = `${item.action || ''} ${item.details || ''}`.toLowerCase();
    if (
      raw.includes('login failed') ||
      raw.includes('failed login') ||
      raw.includes('signed in') ||
      raw.includes('logged in') ||
      raw.includes('login')
    ) {
      return 'Authentication';
    }
    if (raw.includes('sold') || raw.includes('sale')) {
      return 'Sales & Revenue';
    }
    if (raw.includes('expense') || raw.includes('payment') || raw.includes('paid')) {
      return 'Expenses';
    }
    switch (item.category) {
      case 'Task':
        return 'Tasks';
      case 'Health':
        return 'Health Care';
      case 'Feed':
        return 'Feed & Inventory';
      case 'Breeding':
        return 'Breeding';
      case 'Quarantine':
        return 'Quarantine';
      case 'Mortality':
        return 'Mortality';
      default:
        return 'Herd Operations';
    }
  };

  // Clean concise description text
  const getDescriptionText = (item: FarmActivity): string => {
    const raw = `${item.action || ''} ${item.details || ''}`.toLowerCase();
    if (
      raw.includes('login failed') ||
      raw.includes('failed login') ||
      raw.includes('authentication failed')
    ) {
      return 'Failed login';
    }
    if (
      raw.includes('signed in') ||
      raw.includes('logged in') ||
      raw.includes('successful login')
    ) {
      return 'Successful login';
    }
    const act = (item.action || '').trim();
    const det = (item.details || '').trim();
    if (!det || det.startsWith('Marked done by') || det.toLowerCase() === act.toLowerCase()) {
      return act || '—';
    }
    return `${act} — ${det}`;
  };

  // Distinct staff and team members from activities & workers
  const distinctUsers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; role: string }>();

    const ownerName = user?.owner_name || 'Farm Owner / Admin';
    map.set(ownerName.toLowerCase(), {
      id: 'owner',
      name: ownerName,
      role: 'Owner',
    });

    workers.forEach(w => {
      if (w.full_name) {
        map.set(w.full_name.toLowerCase(), {
          id: w.id,
          name: w.full_name,
          role: w.role || 'Staff',
        });
      }
    });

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
      const isAuthEvent = actionText.includes('signed in') || actionText.includes('login');
      const timeStr = isAuthEvent
        ? String(item.timestamp || '').slice(0, 19)
        : String(item.timestamp || '').slice(0, 16);
      const userStr = String(item.user_name || '').trim().toLowerCase();
      const sig = isAuthEvent
        ? `${actionText}::${timeStr}::${userStr}::${id}`
        : `${actionText}::${timeStr}::${userStr}`;

      if (seenIds.has(id) || seenSignatures.has(sig)) continue;
      seenIds.add(id);
      seenSignatures.add(sig);
      uniqueList.push(item);
    }

    return uniqueList.filter(item => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const mod = getModuleName(item).toLowerCase();
        const actMeta = getActionMeta(item).label.toLowerCase();
        const desc = getDescriptionText(item).toLowerCase();
        const usr = (item.user_name || '').toLowerCase();
        if (!mod.includes(q) && !actMeta.includes(q) && !desc.includes(q) && !usr.includes(q)) {
          return false;
        }
      }

      if (userFilter !== 'all') {
        const itemUser = (item.user_name || '').trim().toLowerCase();
        if (itemUser !== userFilter.toLowerCase()) {
          return false;
        }
      }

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
  }, [activities, searchQuery, userFilter, dateFilter]);

  // Pagination calculation
  const effectivePageSize = pageSize === 'all' ? Math.max(1, filteredActivities.length) : pageSize;
  const totalItems = filteredActivities.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectivePageSize));
  const startIndex = (currentPage - 1) * effectivePageSize;
  const paginatedActivities = filteredActivities.slice(startIndex, startIndex + effectivePageSize);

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
          await logActivity(logAction.trim(), logModule, logDetails.trim() || undefined);
        },
        'Saving Activity Entry...',
        'Recording entry into activity log'
      );

      showToast('Activity logged', 'success');
      setLogAction('');
      setLogDetails('');
      setLogModule('General');
      setIsLogModalOpen(false);
    } catch (err: any) {
      showToast(err.message || 'Failed to save log entry', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleExportCSV = () => {
    if (filteredActivities.length === 0) {
      showToast('No activity records available to export', 'info');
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
    const headers = ['Date & Time', 'Staff', 'Role', 'Action', 'Module', 'Description'];
    const rows = filteredActivities.map(a => {
      const actionMeta = getActionMeta(a);
      const modName = getModuleName(a);
      const desc = getDescriptionText(a);
      return [
        safeCell(formatDateTime(a.timestamp)),
        safeCell(a.user_name || 'System Operator'),
        safeCell(a.user_role || 'Staff'),
        safeCell(actionMeta.label),
        safeCell(modName),
        safeCell(desc),
      ];
    });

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
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white dark:border-stone-800">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-[#04342C] text-[#E7F4EE] flex items-center justify-center shrink-0 shadow-xs border border-white">
            <Activity className="w-5 h-5 text-[#5DCAA5]" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-stone-100 tracking-tight">
            All Activity
          </h1>
        </div>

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

          {isOwner && (
            <OwnerExportMenu
              onExportPDF={async () => {
                const list = filteredActivities;
                if (list.length === 0) {
                  showToast('No activity logs match current filters.', 'info');
                  return;
                }
                const ok = await exportBrandedSectionPDF({
                  title: 'FARM ACTIVITY AUDIT LOGS',
                  subtitle: `${list.length} logged event(s)`,
                  farmName: user?.farm_name || farmName || 'Lula Farm',
                  userEmail: user?.email || 'farmlula7@gmail.com',
                  farmLocation: user?.location || 'Sidindi, Kenya',
                  farmLogo: user?.logo_url,
                  filename: 'activity_logs',
                  kpis: [
                    { label: 'Total Logs', value: String(activities.length) },
                    { label: 'Filtered Events', value: String(list.length) },
                    { label: 'Today Events', value: String(todayCount) },
                    { label: 'Team Contributors', value: String(distinctUsers.length) },
                  ],
                  sections: [
                    {
                      headers: ['NO', 'DATE & TIME', 'USER', 'ROLE', 'MODULE', 'ACTION', 'DESCRIPTION'],
                      rows: list.map((a, i) => [
                        i + 1,
                        formatDateTime(a.timestamp),
                        a.user_name || 'Farm System',
                        a.user_role || 'Staff',
                        getModuleName(a),
                        getActionMeta(a).label,
                        getDescriptionText(a),
                      ]),
                      statusColumnIndexes: [5],
                    },
                  ],
                });
                if (ok) showToast(`Exported ${list.length} activity logs to PDF.`, 'success');
              }}
              onExportExcel={async () => {
                const list = filteredActivities;
                if (list.length === 0) {
                  showToast('No activity logs match current filters.', 'info');
                  return;
                }
                const ok = await downloadBrandedExcel({
                  farmName: user?.farm_name || farmName || 'Lula Farm',
                  filename: 'activity_logs',
                  sheets: [
                    {
                      sheetName: 'Activity Logs',
                      title: 'Farm Activity Audit Logs',
                      subtitle: `Events: ${list.length} | Date Filter: ${dateFilter}`,
                      columns: [
                        { header: 'No', width: 7, align: 'center' },
                        { header: 'Date & Time', width: 20, align: 'left' },
                        { header: 'User', width: 20, align: 'left', bold: true },
                        { header: 'Role', width: 12, align: 'center', statusStyled: true },
                        { header: 'Module', width: 18, align: 'left' },
                        { header: 'Action', width: 15, align: 'center', statusStyled: true },
                        { header: 'Description', width: 46, align: 'left' },
                      ],
                      rows: list.map((a, i) => [
                        i + 1,
                        formatDateTime(a.timestamp),
                        a.user_name || 'Farm System',
                        a.user_role || 'Staff',
                        getModuleName(a),
                        getActionMeta(a).label,
                        getDescriptionText(a),
                      ]),
                    },
                  ],
                });
                if (ok) showToast(`Exported ${list.length} activity logs to Excel (.xlsx).`, 'success');
              }}
              onExportCSV={handleExportCSV}
            />
          )}

          <button
            type="button"
            onClick={() => setIsLogModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#0F6E56] hover:bg-[#085041] dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Activity</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Total Logs</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
            {activities.length}
          </div>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Today</span>
            <Clock className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
            {todayCount}
          </div>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Team</span>
            <Users className="w-4 h-4 text-[#0F6E56] dark:text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
            {distinctUsers.length}
          </div>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs">
          <div className="flex items-center justify-between text-stone-500 dark:text-stone-400 mb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Health &amp; Bio</span>
            <ShieldAlert className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white font-mono">
            {healthSecurityCount}
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search activity by staff, action, module, or description..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-400"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={userFilter}
              onChange={e => setUserFilter(e.target.value)}
              className="px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-stone-400"
            >
              <option value="all">All Staff</option>
              {distinctUsers.map(u => (
                <option key={u.id} value={u.name}>
                  {u.name} ({u.role})
                </option>
              ))}
            </select>

            <select
              value={dateFilter}
              onChange={e => setDateFilter(e.target.value as any)}
              className="px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-stone-400"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="7days">Last 7 Days</option>
              <option value="30days">Last 30 Days</option>
            </select>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {paginatedActivities.length === 0 ? (
        <div className="bg-white dark:bg-[#131F1A] rounded-2xl border border-white dark:border-stone-800 p-10 text-center space-y-2 shadow-xs">
          <Activity className="w-8 h-8 text-stone-300 dark:text-stone-600 mx-auto" />
          <h4 className="text-sm font-bold text-stone-700 dark:text-stone-300">No activity logs found</h4>
        </div>
      ) : (
        <>
          {/* Mobile View (< 768px): Herd-Record Style Cards */}
          <div className="md:hidden space-y-2.5">
            {paginatedActivities.map((item, idx) => {
              const staffName = item.user_name || 'System Operator';
              const staffRole = item.user_role || 'Staff';
              const actionMeta = getActionMeta(item);
              const moduleName = getModuleName(item);
              const description = getDescriptionText(item);
              const isExpanded = !!expandedMobileIds[item.id];

              return (
                <div
                  key={`mobile-act-${item.id || idx}`}
                  className="p-4 rounded-2xl bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 shadow-xs space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#0A2E25] text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {getInitials(staffName)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                          {staffName}
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400">
                          {staffRole}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className={`text-xs block ${actionMeta.toneClass}`}>
                        {actionMeta.label}
                      </span>
                      <span className="text-[11px] font-mono text-stone-500 dark:text-stone-400 block mt-0.5">
                        {formatDateTime(item.timestamp)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-2 border-t border-stone-100 dark:border-stone-800">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-stone-400 text-[11px] uppercase tracking-wide shrink-0">Module:</span>
                      <span className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                        {moduleName}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleMobileExpand(item.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 p-1 rounded-md shrink-0"
                    >
                      <span>{isExpanded ? 'Less' : 'Details'}</span>
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="pt-2 border-t border-dashed border-stone-200 dark:border-stone-800 text-xs text-stone-700 dark:text-stone-300 leading-relaxed">
                      {description}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop & Tablet Table View (Sticky #0F6E56 Header matching Herd Records Table) */}
          <div className="hidden md:block bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto max-h-[calc(100vh-250px)] overflow-y-auto">
              <table className="w-full text-left text-sm border-collapse record-table-grid">
                <thead className="sticky top-0 z-20 select-none bg-[#0F6E56] text-white">
                  <tr className="bg-[#0F6E56] text-xs font-bold text-white uppercase tracking-wider">
                    <th className="px-4 py-3.5 bg-[#0F6E56] text-white font-bold whitespace-nowrap">
                      Date &amp; Time
                    </th>
                    <th className="px-4 py-3.5 bg-[#0F6E56] text-white font-bold whitespace-nowrap">
                      Staff
                    </th>
                    <th className="px-4 py-3.5 bg-[#0F6E56] text-white font-bold whitespace-nowrap">
                      Action
                    </th>
                    <th className="px-4 py-3.5 bg-[#0F6E56] text-white font-bold whitespace-nowrap">
                      Module
                    </th>
                    <th className="px-4 py-3.5 bg-[#0F6E56] text-white font-bold">
                      Description
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-[#131F1A] divide-stone-200/60 dark:divide-stone-800/80">
                  {paginatedActivities.map((item, idx) => {
                    const isEven = idx % 2 === 1;
                    const staffName = item.user_name || 'System Operator';
                    const staffRole = item.user_role || 'Staff';
                    const actionMeta = getActionMeta(item);
                    const moduleName = getModuleName(item);
                    const description = getDescriptionText(item);

                    return (
                      <tr
                        key={item.id || idx}
                        className={`transition-colors ${
                          isEven ? 'bg-[#F4FBF8] dark:bg-[#101B16]' : 'bg-white dark:bg-[#131F1A]'
                        } hover:bg-stone-100/70 dark:hover:bg-stone-800/40`}
                      >
                        {/* 1. Date & Time */}
                        <td
                          className="px-4 py-3 font-mono text-xs text-stone-700 dark:text-stone-300 whitespace-nowrap align-middle"
                          title={item.timestamp ? new Date(item.timestamp).toLocaleString() : undefined}
                        >
                          {formatDateTime(item.timestamp)}
                        </td>

                        {/* 2. Staff */}
                        <td className="px-4 py-3 whitespace-nowrap align-middle">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-[#0A2E25] text-white font-bold text-xs flex items-center justify-center shrink-0">
                              {getInitials(staffName)}
                            </div>
                            <div className="leading-tight">
                              <div className="font-bold text-stone-900 dark:text-stone-100 text-xs sm:text-sm">
                                {staffName}
                              </div>
                              <div className="text-[11px] text-stone-500 dark:text-stone-400">
                                {staffRole}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* 3. Action */}
                        <td className="px-4 py-3 whitespace-nowrap align-middle">
                          <span className={`text-xs sm:text-sm ${actionMeta.toneClass}`}>
                            {actionMeta.label}
                          </span>
                        </td>

                        {/* 4. Module */}
                        <td className="px-4 py-3 whitespace-nowrap text-xs sm:text-sm text-stone-600 dark:text-stone-300 align-middle">
                          {moduleName}
                        </td>

                        {/* 5. Description */}
                        <td className="px-4 py-3 text-xs sm:text-sm text-stone-800 dark:text-stone-200 align-middle">
                          {description}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Pagination */}
      {filteredActivities.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalRecords={totalItems}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[15, 25, 50, 100, 'all']}
          itemName="logs"
        />
      )}

      {/* Log Activity Modal */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="relative w-full max-w-lg bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 dark:border-stone-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  Log Activity
                </h3>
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
                  Module
                </label>
                <select
                  value={logModule}
                  onChange={e => setLogModule(e.target.value as any)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-stone-400"
                >
                  <option value="General">Herd Operations</option>
                  <option value="Task">Tasks</option>
                  <option value="Health">Health Care</option>
                  <option value="Feed">Feed &amp; Inventory</option>
                  <option value="Breeding">Breeding</option>
                  <option value="Quarantine">Quarantine</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block mb-1">
                  Action *
                </label>
                <input
                  type="text"
                  placeholder="e.g. Completed evening herd count"
                  value={logAction}
                  onChange={e => setLogAction(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-stone-400"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-700 dark:text-stone-300 block mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Details..."
                  value={logDetails}
                  onChange={e => setLogDetails(e.target.value)}
                  className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-850 border border-stone-200 dark:border-stone-700 rounded-xl text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-stone-400"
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

