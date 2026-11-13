import React from 'react';
import {
  Users,
  MapPin,
  ArrowUpRight
} from 'lucide-react';
import { UserRole, WorkerRecord, FarmUser } from '../types';

interface RecentUsersMonitorProps {
  workers: WorkerRecord[];
  currentUser?: FarmUser | null;
  activeRole: UserRole;
  activeStaffUser?: WorkerRecord | null;
  onNavigateToUserManagement?: () => void;
}

interface AssignedUser {
  id: string;
  fullName: string;
  role: UserRole;
  assignedPlace: string;
}

export const ActiveUsersMonitor: React.FC<RecentUsersMonitorProps> = ({
  workers = [],
  currentUser,
  onNavigateToUserManagement,
}) => {
  // Compile list of active users with their name and assigned places
  const assignedUsers: AssignedUser[] = React.useMemo(() => {
    const list: AssignedUser[] = [];

    // 1. Primary Farm Administrator / Owner
    list.push({
      id: 'owner-primary',
      fullName: currentUser?.owner_name || 'Blasio Odhiambo',
      role: 'Owner',
      assignedPlace: currentUser?.location?.trim() || 'Farm Executive Headquarters',
    });

    // 2. All Registered Staff & Managers from Database
    workers.forEach(w => {
      list.push({
        id: w.id,
        fullName: w.full_name,
        role: w.role || 'Staff',
        assignedPlace: w.location?.trim() || 'Barn 1 - Production',
      });
    });

    return list;
  }, [currentUser, workers]);

  return (
    <div
      id="admin-active-users-monitor"
      className="rounded-2xl p-5 sm:p-6 bg-white dark:bg-[#131F1A] border border-emerald-200/85 dark:border-emerald-800/60 shadow-2xs space-y-4"
    >
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-100 dark:border-emerald-800/50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0 shadow-2xs">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white tracking-tight">
                Active Users
              </h3>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50">
                {assignedUsers.length} Users
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Assigned places and stations for farm personnel.
            </p>
          </div>
        </div>

        {onNavigateToUserManagement && (
          <button
            type="button"
            onClick={onNavigateToUserManagement}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0e382c] hover:bg-[#13493a] dark:bg-emerald-600 dark:hover:bg-emerald-500 text-white text-xs font-semibold shadow-2xs transition-colors shrink-0 self-start sm:self-center cursor-pointer"
          >
            <span>Assign Stations</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Roster: Just the name and assigned place */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {assignedUsers.map(user => {
          const roleBadgeColor =
            user.role === 'Owner'
              ? 'bg-[#DCF3E7] dark:bg-emerald-950/90 text-[#0e382c] dark:text-emerald-200 border-emerald-300 dark:border-emerald-700'
              : user.role === 'Vet'
              ? 'bg-teal-100 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border-teal-200 dark:border-teal-800'
              : 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';

          const avatarBg =
            user.role === 'Owner'
              ? 'bg-[#0e382c] text-white'
              : user.role === 'Vet'
              ? 'bg-teal-600 text-white'
              : 'bg-emerald-600 text-white';

          return (
            <div
              key={user.id}
              className="p-3.5 rounded-xl border bg-emerald-50/30 dark:bg-emerald-950/25 border-emerald-200/75 dark:border-emerald-800/45 hover:border-emerald-400 dark:hover:border-emerald-600/70 transition-all shadow-2xs"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs ${avatarBg}`}>
                  {user.fullName.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-xs text-stone-900 dark:text-stone-100 truncate">
                    {user.fullName}
                  </div>
                  <div className="mt-0.5">
                    <span className={`inline-block px-1.5 py-0.5 rounded-md text-[10px] font-bold border ${roleBadgeColor}`}>
                      {user.role}
                    </span>
                  </div>
                </div>
              </div>

              {/* Assigned Place */}
              <div className="mt-3 pt-2.5 border-t border-emerald-200/50 dark:border-emerald-800/40 flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] text-stone-400 uppercase tracking-wider block font-semibold">
                    Assigned Place
                  </span>
                  <span className="text-xs font-semibold text-stone-800 dark:text-stone-200 truncate block">
                    {user.assignedPlace}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const RecentUsersMonitor = ActiveUsersMonitor;
