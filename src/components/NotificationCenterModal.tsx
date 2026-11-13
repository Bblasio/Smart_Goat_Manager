import React, { useState, useMemo, useEffect } from 'react';
import {
  Bell,
  X,
} from 'lucide-react';
import {
  RoleFarmAlert,
  getRoleSpecificAlerts,
  playNotificationChime,
} from '../utils/notificationHelper';
import { useFarm } from '../context/FarmContext';
import { AppView } from '../types';

interface NotificationCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  notifications?: any[];
  todayNotifications?: any[];
  upcomingNotifications?: any[];
  dismissedIds?: string[];
  onDismiss?: (id: string) => void;
  onDismissAllToday?: () => void;
  onNavigate?: (view: AppView, subTab?: string) => void;
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    activeRole = 'Owner',
    goats,
    breeding,
    health,
    feeds,
    medications,
    fodder,
    farmTasks,
    vaccinationEvents,
    sales,
    expenses,
    quarantineRecords,
    farmInputs,
  } = useFarm();

  const [activeFilter, setActiveFilter] = useState<string>('All');
  
  // Track read notification IDs
  const [readAlertIds, setReadAlertIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('sgm_read_role_alerts');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Track cleared notification IDs so they are completely removed from the view
  const [clearedAlertIds, setClearedAlertIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem('sgm_cleared_role_alerts');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Native notification permission tracking
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  // Track if user was already prompted so it is only asked once for the first time
  const [hasPromptedPermission, setHasPromptedPermission] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        if (Notification.permission === 'granted' || Notification.permission === 'denied') {
          return true;
        }
      }
      return localStorage.getItem('sgm_push_permission_prompted') === 'true';
    } catch {
      return false;
    }
  });

  // Role subtitle matching screenshots
  const roleSubtitle = useMemo(() => {
    if (activeRole === 'Vet') {
      return 'Clinical cases, treatments and scheduled animal care';
    }
    if (activeRole === 'Staff') {
      return 'Assigned duties, animal care and farm operations';
    }
    return 'Key farm updates requiring your attention';
  }, [activeRole]);

  // Role filter tabs matching screenshots
  const filterTabs = useMemo(() => {
    if (activeRole === 'Vet') {
      return ['All', 'Health Cases', 'Vaccinations', 'Treatments', 'Quarantine'];
    }
    if (activeRole === 'Staff') {
      return ['All', 'My Tasks', 'Herd Care', 'Feed & Supply', 'Inventory', 'Expenses'];
    }
    // Owner
    return ['All', 'Health & Vet', 'Herd', 'Breeding', 'Inventory', 'Finance'];
  }, [activeRole]);

  // Reset active filter when role changes
  useEffect(() => {
    setActiveFilter('All');
  }, [activeRole]);

  // Generate role-specific alerts strictly from today and accurate stock overview page
  const rawAlerts: RoleFarmAlert[] = useMemo(() => {
    return getRoleSpecificAlerts(
      activeRole,
      goats,
      breeding,
      health,
      feeds,
      medications,
      fodder,
      farmTasks || [],
      vaccinationEvents,
      sales,
      expenses,
      quarantineRecords,
      farmInputs || []
    );
  }, [
    activeRole,
    goats,
    breeding,
    health,
    feeds,
    medications,
    fodder,
    farmTasks,
    vaccinationEvents,
    sales,
    expenses,
    quarantineRecords,
    farmInputs,
  ]);

  // Filter out any alerts that have been cleared
  const activeAlerts = useMemo(() => {
    return rawAlerts.filter(a => !clearedAlertIds.includes(a.id));
  }, [rawAlerts, clearedAlertIds]);

  // Filter alerts by selected tab category
  const filteredAlerts = useMemo(() => {
    if (activeFilter === 'All') return activeAlerts;
    return activeAlerts.filter(a => a.category.toLowerCase() === activeFilter.toLowerCase());
  }, [activeAlerts, activeFilter]);

  if (!isOpen) return null;

  // Handle explicit Allow Notification request
  const handleAllowNotification = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const permission = await Notification.requestPermission();
        setPermissionStatus(permission);
        setHasPromptedPermission(true);
        try {
          localStorage.setItem('sgm_push_permission_prompted', 'true');
        } catch {}
        if (permission === 'granted') {
          playNotificationChime();
          new Notification('Lula Farm', {
            body: 'Push notifications are now enabled on your device.',
            icon: '/favicon.ico',
          });
        }
      } catch {
        setHasPromptedPermission(true);
        try {
          localStorage.setItem('sgm_push_permission_prompted', 'true');
        } catch {}
      }
    }
  };

  // Mark all currently visible alerts as read
  const handleMarkAllAsRead = () => {
    const ids = filteredAlerts.map(a => a.id);
    const updated = Array.from(new Set([...readAlertIds, ...ids]));
    setReadAlertIds(updated);
    try {
      localStorage.setItem('sgm_read_role_alerts', JSON.stringify(updated));
    } catch {}
  };

  // Clear button removes alerts from the display immediately
  const handleClearRead = () => {
    const idsToClear = readAlertIds.length > 0
      ? readAlertIds
      : filteredAlerts.map(a => a.id);

    const updated = Array.from(new Set([...clearedAlertIds, ...idsToClear]));
    setClearedAlertIds(updated);
    try {
      localStorage.setItem('sgm_cleared_role_alerts', JSON.stringify(updated));
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="relative bg-white dark:bg-[#131F1A] border border-emerald-200/90 dark:border-emerald-800/60 rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl animate-fade-in text-gray-900 dark:text-gray-100"
        onClick={e => e.stopPropagation()}
      >
        {/* Header matching screenshot */}
        <div className="p-5 sm:p-6 pb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {/* Dark green rounded icon box with white bell */}
            <div className="w-12 h-12 rounded-xl bg-[#0e382c] text-white flex items-center justify-center shrink-0 shadow-xs relative">
              <Bell className="w-6 h-6 stroke-[2]" />
              {filteredAlerts.length > 0 && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#0e382c]" />
              )}
            </div>
            <div>
              <h2 className="font-bold text-xl sm:text-2xl text-gray-900 dark:text-white tracking-tight leading-tight">
                Farm Notifications
              </h2>
              <p className="text-xs sm:text-[13px] text-gray-500 dark:text-gray-400 mt-0.5">
                {roleSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Clean X button */}
            <button
              type="button"
              id="btn-close-notification-modal"
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5 stroke-[2]" />
            </button>
          </div>
        </div>

        {/* Allow Notification Push Banner: Prompt user once for the first time */}
        {!hasPromptedPermission && permissionStatus === 'default' && typeof window !== 'undefined' && 'Notification' in window && (
          <div className="mx-5 sm:mx-6 mb-3 p-3 bg-[#e6f3eb] dark:bg-[#072e20] border border-[#0e382c]/20 dark:border-emerald-800 rounded-xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Bell className="w-4 h-4 text-[#0e382c] dark:text-emerald-400 shrink-0" />
              <p className="text-xs text-gray-800 dark:text-gray-200 font-medium truncate sm:whitespace-normal">
                Allow notifications to receive real-time push alerts on your device.
              </p>
            </div>
            <button
              type="button"
              id="btn-allow-notifications"
              onClick={handleAllowNotification}
              className="px-3 py-1.5 bg-[#0e382c] hover:bg-[#09261e] text-white text-xs font-semibold rounded-lg shrink-0 cursor-pointer shadow-xs transition-colors"
            >
              Allow Notification
            </button>
          </div>
        )}

        {/* Category Pills Bar matching screenshot */}
        <div className="px-5 sm:px-6 pb-4 flex flex-wrap items-center gap-2">
          {filterTabs.map(tab => {
            const isSelected = activeFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                id={`filter-pill-${tab.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => setActiveFilter(tab)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#0e382c] text-white shadow-xs ring-2 ring-emerald-500/40'
                    : 'bg-[#0e382c]/85 hover:bg-[#0e382c] text-white/95'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Alerts Subheader with "Alerts" on Left and "Mark all as read" on Right */}
        <div className="px-5 sm:px-6 pt-2 pb-2 flex items-center justify-between">
          <h3 className="font-bold text-lg text-gray-900 dark:text-gray-100">
            Alerts
          </h3>
          {filteredAlerts.length > 0 && (
            <button
              type="button"
              id="btn-mark-all-as-read"
              onClick={handleMarkAllAsRead}
              className="text-xs font-semibold text-[#0e382c] dark:text-[#5DCAA5] hover:underline cursor-pointer"
            >
              Mark all as read
            </button>
          )}
        </div>

        {/* Notification Items List */}
        <div className="px-5 sm:px-6 max-h-[50vh] overflow-y-auto divide-y divide-gray-100 dark:divide-stone-800/80">
          {filteredAlerts.length === 0 ? (
            <div className="py-14 text-center text-gray-500 dark:text-gray-400">
              <p className="text-sm font-semibold">No notifications for today.</p>
              <p className="text-xs text-gray-400 mt-1">All farm records and stocks for today are up-to-date.</p>
            </div>
          ) : (
            filteredAlerts.map(alert => {
              const isRead = readAlertIds.includes(alert.id);

              // Accent bar colors matching template
              let barColorClass = 'bg-amber-500';
              if (alert.color === 'red') barColorClass = 'bg-red-500';
              else if (alert.color === 'green') barColorClass = 'bg-emerald-500';
              else if (alert.color === 'blue') barColorClass = 'bg-teal-500';

              return (
                <div
                  key={alert.id}
                  className={`py-3.5 flex items-start justify-between gap-3 transition-opacity ${
                    isRead ? 'opacity-50' : 'opacity-100'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {/* Vertical colored indicator bar */}
                    <div
                      className={`w-1 self-stretch rounded-full shrink-0 ${barColorClass}`}
                      style={{ minHeight: '36px' }}
                    />
                    <div className="min-w-0">
                      <h4 className="font-bold text-sm text-gray-900 dark:text-gray-100 leading-snug">
                        {alert.title}
                      </h4>
                      <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 leading-snug">
                        {alert.description}
                      </p>
                    </div>
                  </div>

                  {/* Timestamp on right - strictly NO action buttons */}
                  <div className="text-xs text-gray-500 dark:text-gray-400 shrink-0 font-medium whitespace-nowrap ml-3 pt-0.5">
                    {alert.timestamp}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Mint Green Bottom Footer */}
        <div className="bg-[#e6f3eb] dark:bg-[#072e20] px-5 sm:px-6 py-3.5 flex items-center justify-between rounded-b-2xl mt-1 border-t border-[#d8ebe0] dark:border-stone-800">
          <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
            Showing {filteredAlerts.length} notification{filteredAlerts.length === 1 ? '' : 's'}
          </span>

          {filteredAlerts.length > 0 && (
            <button
              type="button"
              id="btn-clear-read-notifications"
              onClick={handleClearRead}
              className="bg-[#0e382c] hover:bg-[#09261e] text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
