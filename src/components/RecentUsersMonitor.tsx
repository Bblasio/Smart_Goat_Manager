import React, { useState } from 'react';
import {
  Users,
  ShieldCheck,
  UserCheck,
  Clock,
  ArrowUpRight,
  Search,
  CheckCircle2,
  Circle,
  Building,
  Mail,
  Phone
} from 'lucide-react';
import { UserRole, WorkerRecord, FarmUser } from '../types';

interface RecentUsersMonitorProps {
  workers: WorkerRecord[];
  currentUser?: FarmUser | null;
  activeRole: UserRole;
  activeStaffUser?: WorkerRecord | null;
  onNavigateToUserManagement?: () => void;
}

export const RecentUsersMonitor: React.FC<RecentUsersMonitorProps> = ({
  workers = [],
  currentUser,
  activeRole,
  activeStaffUser,
  onNavigateToUserManagement,
}) => {
  const [filterRole, setFilterRole] = useState<'all' | 'Owner' | 'Manager' | 'Staff'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Format date helper for human-readable timestamps
  const formatLoginTime = (isoString?: string, isCurrentlyOnline?: boolean) => {
    if (isCurrentlyOnline) return 'Active now (Current session)';
    if (!isoString) return 'Pending first login';

    try {
      const d = new Date(isoString);
      if (isNaN(d.getTime())) return isoString;

      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMins / 60);

      const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

      if (diffMins < 2) return `Just now (${timeStr})`;
      if (diffMins < 60) return `${diffMins}m ago (${timeStr})`;
      if (diffHours < 24) return `Today at ${timeStr}`;
      return `${dateStr} at ${timeStr}`;
    } catch {
      return isoString;
    }
  };

  // Compile combined system user roster: Primary Farm Owner + Registered Workers
  const systemUsers = React.useMemo(() => {
    const list: Array<{
      id: string;
      fullName: string;
      username?: string;
      email?: string;
      phone?: string;
      location?: string;
      role: UserRole;
      lastLogin?: string;
      isOnline: boolean;
      isOwner: boolean;
    }> = [];

    // 1. Primary Farm Administrator / Owner
    const isOwnerActive = activeRole === 'Owner';
    const ownerLastLogin = typeof window !== 'undefined'
      ? localStorage.getItem('sgm_owner_last_login') || new Date().toISOString()
      : new Date().toISOString();

    list.push({
      id: 'owner-primary',
      fullName: currentUser?.owner_name || 'Farm Administrator',
      username: 'admin',
      email: currentUser?.email || 'admin@farm.com',
      phone: currentUser?.phone || 'HQ Line',
      location: currentUser?.location || 'Farm Executive Headquarters',
      role: 'Owner',
      lastLogin: ownerLastLogin,
      isOnline: isOwnerActive,
      isOwner: true,
    });

    // 2. All Registered Staff & Managers from Database
    workers.forEach(w => {
      const isOnline = activeStaffUser?.id === w.id || (activeRole === w.role && activeStaffUser?.username === w.username);
      list.push({
        id: w.id,
        fullName: w.full_name,
        username: w.username,
        email: w.email,
        phone: w.phone,
        location: w.location || 'Barn 1 - Production',
        role: w.role || 'Staff',
        lastLogin: w.last_login || w.created_at,
        isOnline: Boolean(isOnline),
        isOwner: false,
      });
    });

    return list;
  }, [currentUser, workers, activeRole, activeStaffUser]);

  // Filtered roster
  const filteredUsers = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return systemUsers.filter(u => {
      const matchesRole = filterRole === 'all' || u.role === filterRole;
      const matchesQuery =
        !q ||
        u.fullName.toLowerCase().includes(q) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.username && u.username.toLowerCase().includes(q)) ||
        (u.location && u.location.toLowerCase().includes(q));
      return matchesRole && matchesQuery;
    });
  }, [systemUsers, filterRole, searchQuery]);

  const onlineCount = systemUsers.filter(u => u.isOnline).length;
  const totalCount = systemUsers.length;

  return (
    <div
      id="admin-recent-users-monitor"
      className="rounded-2xl p-5 sm:p-6 bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 shadow-2xs space-y-4"
    >
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-stone-100 dark:border-stone-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0 shadow-2xs">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white tracking-tight">
                Recent Users &amp; System Access Monitor
              </h3>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span>{onlineCount} Active Online</span>
              </span>
              <span className="text-xs text-stone-400 font-medium">
                • {totalCount} Total Accounts
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Live oversight for farm administrators: inspect last login times, timestamps, and active user sessions.
            </p>
          </div>
        </div>

        {onNavigateToUserManagement && (
          <button
            type="button"
            onClick={onNavigateToUserManagement}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 hover:bg-black dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-900 text-xs font-semibold shadow-2xs transition-colors shrink-0 self-start sm:self-center"
          >
            <span>User Management</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filter and Search controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {(['all', 'Owner', 'Manager', 'Staff'] as const).map(role => (
            <button
              key={role}
              type="button"
              onClick={() => setFilterRole(role)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                filterRole === role
                  ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900 shadow-2xs'
                  : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700'
              }`}
            >
              {role === 'all' ? `All Users (${totalCount})` : `${role}s (${systemUsers.filter(u => u.role === role).length})`}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search by name, role or email..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-800/60 text-xs text-stone-900 dark:text-white placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
      </div>

      {/* Users table */}
      <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
        <table className="w-full text-left text-xs text-stone-700 dark:text-stone-300">
          <thead className="bg-stone-50 dark:bg-stone-800/60 text-stone-500 dark:text-stone-400 font-semibold border-b border-stone-200 dark:border-stone-800 text-[11px] uppercase tracking-wider">
            <tr>
              <th className="py-3 px-4">User &amp; Identity</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Current Status</th>
              <th className="py-3 px-4">Last Login / Activity Time</th>
              <th className="py-3 px-4">Assigned Location</th>
              <th className="py-3 px-4 text-right">Access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 dark:divide-stone-800 bg-white dark:bg-stone-900">
            {filteredUsers.length > 0 ? (
              filteredUsers.map(u => {
                const roleBadgeClass =
                  u.role === 'Owner'
                    ? 'bg-purple-100 dark:bg-purple-950/70 text-purple-800 dark:text-purple-300 border-purple-200 dark:border-purple-800'
                    : u.role === 'Manager'
                    ? 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                    : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';

                return (
                  <tr
                    key={u.id}
                    className="hover:bg-stone-50/70 dark:hover:bg-stone-800/40 transition-colors"
                  >
                    {/* User Identity */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs ${
                            u.isOwner
                              ? 'bg-purple-600 text-white'
                              : u.role === 'Manager'
                              ? 'bg-blue-600 text-white'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {u.fullName.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-stone-900 dark:text-stone-100 truncate">
                            {u.fullName}
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                            {u.email || u.username || 'staff'}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Role */}
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${roleBadgeClass}`}>
                        {u.role}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4">
                      {u.isOnline ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                          <span>Active Now</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400">
                          <span className="w-1.5 h-1.5 rounded-full bg-stone-400" />
                          <span>Offline</span>
                        </span>
                      )}
                    </td>

                    {/* Last Login Time */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 font-mono text-xs text-stone-900 dark:text-stone-200">
                        <Clock className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span>{formatLoginTime(u.lastLogin, u.isOnline)}</span>
                      </div>
                    </td>

                    {/* Location */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300">
                        <Building className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                        <span className="truncate max-w-[140px]">{u.location || 'Main Barn'}</span>
                      </div>
                    </td>

                    {/* Action */}
                    <td className="py-3 px-4 text-right">
                      {onNavigateToUserManagement && (
                        <button
                          type="button"
                          onClick={onNavigateToUserManagement}
                          className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                        >
                          View &rarr;
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={6} className="py-8 text-center text-stone-500 dark:text-stone-400">
                  No matching users found for "{searchQuery}".
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
