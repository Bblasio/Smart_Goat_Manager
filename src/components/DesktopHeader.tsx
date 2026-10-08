import React, { useState, useRef, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { formatActiveDurationCompact } from '../utils/dateHelper';
import { AppView, UserRole } from '../types';
import {
  Bell,
  Menu,
  ChevronDown,
  User,
  Settings,
  LogOut,
  RotateCcw,
  Search,
  Calendar,
  ShieldCheck,
  Briefcase,
  UserCheck
} from 'lucide-react';

interface DesktopHeaderProps {
  activeTab: AppView;
  setActiveTab: (tab: AppView, subTab?: string) => void;
  onOpenSearchModal: () => void;
  onOpenNotificationModal: () => void;
  todayNotificationCount: number;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

export const DesktopHeader: React.FC<DesktopHeaderProps> = ({
  activeTab: _activeTab,
  setActiveTab,
  onOpenSearchModal,
  onOpenNotificationModal,
  todayNotificationCount,
  isSidebarCollapsed: _isSidebarCollapsed = false,
  onToggleSidebar,
}) => {
  const {
    farmName,
    user,
    daysActive,
    logout,
    isDemoMode,
    resetToSampleData,
    activeRole,
    activeStaffUser,
  } = useFarm();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const displayName = activeStaffUser?.full_name || user?.owner_name || user?.manager_name || (activeRole === 'Owner' ? 'Farm Owner' : activeRole === 'Manager' ? 'Farm Manager' : 'Field Staff');
  const displayFarmName = farmName || user?.farm_name || 'Smart Goat Farm';

  const getPageTitle = (tab: AppView): string => {
    switch (tab) {
      case 'dashboard': return 'Dashboard';
      case 'records': return 'Herd Records';
      case 'breeding_estimator': return 'Breeding';
      case 'health_vet': return 'Health & Vet';
      case 'tasks': return 'Daily Tasks';
      case 'feed_supply': return 'Feed & Supply';
      case 'reports': return 'Finances & Reports';
      case 'settings': return 'Farm Settings';
      case 'profile': return 'Farmer Profile';
      default: return 'Farm Management';
    }
  };

  return (
    <header className="no-print sticky top-0 z-30 h-13 w-full bg-white dark:bg-[#1A1A18] border-b border-[#E3E1D8] dark:border-[#2D2D29] px-3 sm:px-5 flex items-center justify-between shadow-2xs transition-colors">
      {/* Left: Navigation Menu Toggle + Current Page Title (Farm Name is on Left Navigation Pane) */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
        {/* Hamburger / Toggle Button */}
        {onToggleSidebar && (
          <button
            type="button"
            id="btn-header-sidebar-toggle"
            onClick={onToggleSidebar}
            className="p-2 text-[#5F5E5A] dark:text-[#B4B2A9] hover:bg-[#E7F4EE] dark:hover:bg-[#04342C] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5] active:bg-[#085041]/15 rounded-lg transition-colors cursor-pointer"
            title="Toggle Navigation Menu"
            aria-label="Toggle Navigation Menu"
          >
            <Menu className="w-5 h-5 text-current" strokeWidth={2} />
          </button>
        )}

        {/* Current Active Page Title: 22–24px, 600–700 */}
        <h1 className="text-lg sm:text-[22px] font-semibold text-[#1F1F1D] dark:text-[#F1F0EA] tracking-tight truncate leading-tight">
          {getPageTitle(_activeTab)}
        </h1>
      </div>

      {/* Right: Quick Search + Notification Bell (with notification indicator) + Profile Avatar */}
      <div className="flex items-center gap-1.5 sm:gap-2.5">
        {/* Quick Search Button */}
        <button
          type="button"
          onClick={onOpenSearchModal}
          className="p-2 text-[#5F5E5A] hover:text-[#0F6E56] dark:text-[#B4B2A9] dark:hover:text-[#5DCAA5] hover:bg-[#E7F4EE] dark:hover:bg-[#04342C] active:bg-[#085041]/15 rounded-lg transition-colors cursor-pointer"
          title="Search (Press / or ⌘K)"
        >
          <Search className="w-5 h-5" />
        </button>

        {/* Notification Bell WITH NOTIFICATION INDICATOR BADGE */}
        <button
          type="button"
          id="btn-top-notifications"
          onClick={onOpenNotificationModal}
          className="relative p-2 text-[#5F5E5A] hover:text-[#0F6E56] dark:text-[#B4B2A9] dark:hover:text-[#5DCAA5] hover:bg-[#E7F4EE] dark:hover:bg-[#04342C] active:bg-[#085041]/15 rounded-lg transition-colors cursor-pointer"
          title={todayNotificationCount > 0 ? `Notification Centre (${todayNotificationCount} section${todayNotificationCount > 1 ? 's' : ''} with active alerts)` : 'Notification Centre'}
          aria-label="Notification Centre"
        >
          <Bell className="w-5 h-5 text-current" />
          {todayNotificationCount > 0 && (
            <span
              id="top-notification-badge"
              className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white shadow-xs ring-2 ring-white dark:ring-[#1A1A18] animate-pulse"
            >
              {todayNotificationCount > 99 ? '99+' : todayNotificationCount}
            </span>
          )}
        </button>

        {/* Profile Avatar + Display Name + Chevron Down */}
        <div className="relative" ref={profileMenuRef}>
          <button
            type="button"
            id="btn-header-profile-menu"
            onClick={() => setIsProfileMenuOpen(prev => !prev)}
            className="flex items-center gap-2 py-1 px-1.5 sm:px-2 rounded-lg hover:bg-[#E7F4EE]/60 dark:hover:bg-[#04342C]/50 transition-colors cursor-pointer"
            aria-expanded={isProfileMenuOpen}
          >
            {/* Circular Avatar */}
            <div className="w-8 h-8 rounded-full overflow-hidden border border-[#1D9E75]/30 dark:border-[#5DCAA5]/30 shrink-0 bg-[#E7F4EE] dark:bg-[#04342C]">
              <img
                src={user?.logo_url || '/images/nav/profile.jpg'}
                alt={displayName}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/images/nav/profile.jpg';
                }}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Greeting Text */}
            <span className="text-sm font-medium text-[#1F1F1D] dark:text-[#F1F0EA] hidden sm:inline whitespace-nowrap">
              Hi, {displayName}
            </span>

            {/* Chevron Down */}
            <ChevronDown className={`w-3.5 h-3.5 text-[#8A897F] dark:text-[#7C7A72] transition-transform ${isProfileMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Profile Dropdown Menu */}
          {isProfileMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#1A1A18] border border-[#E3E1D8] dark:border-[#2D2D29] rounded-xl shadow-lg py-1.5 z-50 animate-in fade-in">
              <div className="px-4 py-2 border-b border-[#E3E1D8] dark:border-[#2D2D29]">
                <p className="text-xs text-[#8A897F] dark:text-[#7C7A72]">Signed in as</p>
                <div className="flex items-center justify-between gap-1 mt-0.5">
                  <p className="text-sm font-bold text-[#0F6E56] dark:text-[#5DCAA5] truncate">
                    {displayName}
                  </p>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${
                    activeRole === 'Owner'
                      ? 'bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300'
                      : activeRole === 'Manager'
                      ? 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300'
                      : 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300'
                  }`}>
                    {activeRole}
                  </span>
                </div>
                <p className="text-xs text-[#5F5E5A] dark:text-[#B4B2A9] truncate font-mono mt-0.5">
                  {activeStaffUser?.email || user?.email || 'farm@farm.com'}
                </p>
              </div>

              <div className="py-1 text-xs sm:text-sm font-medium text-[#1F1F1D] dark:text-[#F1F0EA]">
                {activeRole !== 'Staff' && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('profile');
                        setIsProfileMenuOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left hover:bg-[#E7F4EE] dark:hover:bg-[#04342C] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5] active:bg-[#085041]/15 flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <User className="w-4 h-4 text-[#1D9E75] dark:text-[#5DCAA5]" />
                      <span>Farm Profile</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('settings');
                        setIsProfileMenuOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left hover:bg-[#E7F4EE] dark:hover:bg-[#04342C] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5] active:bg-[#085041]/15 flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Settings className="w-4 h-4 text-[#1D9E75] dark:text-[#5DCAA5]" />
                      <span>Settings &amp; Preferences</span>
                    </button>
                  </>
                )}

                {isDemoMode && (
                  <button
                    type="button"
                    onClick={() => {
                      resetToSampleData();
                      setIsProfileMenuOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left hover:bg-[#E7F4EE] dark:hover:bg-[#04342C] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5] active:bg-[#085041]/15 flex items-center gap-2 text-[#854F0B] dark:text-[#EF9F27] cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset Demo Data</span>
                  </button>
                )}
              </div>

              <div className="border-t border-[#E3E1D8] dark:border-[#2D2D29] pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileMenuOpen(false);
                    logout();
                  }}
                  className="w-full px-4 py-2 text-left text-xs sm:text-sm text-[#A32D2D] dark:text-[#F09595] hover:bg-[#FCEBEB] dark:hover:bg-[#501313] flex items-center gap-2 cursor-pointer font-medium transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
