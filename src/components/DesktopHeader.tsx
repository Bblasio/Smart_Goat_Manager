import React, { useState, useRef, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { AppView } from '../types';
import {
  Bell,
  Menu,
  ChevronDown,
  User,
  Settings,
  LogOut,
  Search,
  Loader2,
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
    farmName: _farmName,
    user,
    logout,
    activeStaffUser,
    recordsLoaded,
  } = useFarm();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Close profile dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setIsProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const displayName = activeStaffUser?.full_name || user?.owner_name || 'Blasio Ochieng';

  const getPageTitle = (tab: AppView): string => {
    switch (tab) {
      case 'dashboard': return 'Dashboard';
      case 'records': return 'Herd Records';
      case 'breeding_estimator': return 'Breeding';
      case 'health_vet': return 'Health & Vet';
      case 'tasks': return 'Daily Tasks';
      case 'feed_supply': return 'Inventory Management';
      case 'suppliers':
      case 'supplies': return 'Suppliers';
      case 'reports': return 'Finances & Reports';
      case 'users': return 'User Management';
      case 'activity_logs': return 'Activity Logs';
      case 'settings': return 'Farm Settings';
      case 'profile': return 'Farmer Profile';
      default: return 'Farm Management';
    }
  };

  return (
    <header
      style={{ position: 'sticky', top: 0, zIndex: 40 }}
      className="no-print sticky top-0 z-40 h-14 w-full bg-gradient-to-r from-[#032D24] via-[#04382D] to-[#02231C] border-b border-[#0D6951] px-3 sm:px-5 flex items-center justify-between shadow-sm transition-colors shrink-0"
    >
      {/* Left: Navigation Menu Toggle + Current Page Title */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
        {onToggleSidebar && (
          <button
            type="button"
            id="btn-header-sidebar-toggle"
            onClick={onToggleSidebar}
            className="p-2 text-white bg-[#095C47]/50 hover:bg-[#095C47] border border-[#0D6951] active:bg-[#0D6951] rounded-lg transition-colors cursor-pointer"
            title="Toggle Navigation Menu"
            aria-label="Toggle Navigation Menu"
          >
            <Menu className="w-5 h-5 text-white" strokeWidth={2} />
          </button>
        )}

        <h1 className="text-lg sm:text-[22px] font-bold text-white tracking-tight truncate leading-tight border-l-[3px] border-[#34D399] pl-2.5">
          {getPageTitle(_activeTab)}
        </h1>

        {!recordsLoaded && (
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#095C47]/80 text-white border border-[#34D399]/50 shrink-0 animate-pulse">
            <Loader2 className="w-3 h-3 animate-spin text-[#6EE7B7]" />
            <span>Loading records...</span>
          </span>
        )}
      </div>

      {/* Right: Quick Search + Notification Bell + Profile Avatar with Role Badge */}
      <div className="flex items-center gap-1.5 sm:gap-2.5">
        {/* Quick Search Button */}
        <button
          type="button"
          onClick={onOpenSearchModal}
          className="p-2 text-white bg-[#095C47]/50 hover:bg-[#095C47] border border-[#0D6951] rounded-lg transition-colors cursor-pointer"
          title="Search (Press / or ⌘K)"
        >
          <Search className="w-5 h-5 text-white" />
        </button>

        {/* Notification Bell */}
        <button
          type="button"
          id="btn-top-notifications"
          onClick={onOpenNotificationModal}
          className="relative p-2 text-white bg-[#095C47]/50 hover:bg-[#095C47] border border-[#0D6951] rounded-lg transition-colors cursor-pointer"
          title={todayNotificationCount > 0 ? `Notification Centre (${todayNotificationCount} alert${todayNotificationCount > 1 ? 's' : ''})` : 'Notification Centre'}
          aria-label="Notification Centre"
        >
          <Bell className="w-5 h-5 text-white" />
          {todayNotificationCount > 0 && (
            <span
              id="top-notification-badge"
              className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[11px] font-bold text-white shadow-xs ring-2 ring-[#032D24] animate-pulse"
            >
              {todayNotificationCount > 99 ? '99+' : todayNotificationCount}
            </span>
          )}
        </button>

        {/* Profile Avatar + Active Role Badge + Chevron Down */}
        <div className="relative" ref={profileMenuRef}>
          <button
            type="button"
            id="btn-header-profile-menu"
            onClick={() => setIsProfileMenuOpen(prev => !prev)}
            className="flex items-center gap-2 py-1 px-1.5 sm:px-2.5 rounded-lg bg-[#095C47]/50 hover:bg-[#095C47] border border-[#0D6951] transition-colors cursor-pointer"
            aria-expanded={isProfileMenuOpen}
          >
            {/* Circular Avatar */}
            <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-[#34D399]/70 shrink-0 bg-[#04342C]">
              <img
                src={user?.logo_url || '/images/nav/profile.jpg'}
                alt={displayName}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/images/nav/profile.jpg';
                }}
                className="w-full h-full object-cover"
              />
            </div>

            {/* User Name */}
            <div className="hidden sm:flex flex-col items-start leading-tight">
              <span className="text-xs font-semibold text-white truncate max-w-[130px]">
                {displayName}
              </span>
            </div>

            {/* Chevron Down */}
            <ChevronDown className={`w-3.5 h-3.5 text-[#A7F3D0] transition-transform ${isProfileMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Profile Dropdown Menu */}
          {isProfileMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-[#13201B] border border-emerald-200 dark:border-emerald-800/80 rounded-xl shadow-xl py-1.5 z-50 animate-in fade-in">
              <div className="px-4 py-2.5 border-b border-emerald-100 dark:border-emerald-800/70 bg-emerald-50/50 dark:bg-emerald-950/40">
                <p className="text-sm font-bold text-[#065F46] dark:text-[#34D399] truncate">
                  {displayName}
                </p>
                {user?.email && (
                  <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/70 truncate mt-0.5">
                    {user.email}
                  </p>
                )}
              </div>

              {/* Navigation links */}
              <div className="py-1 text-xs sm:text-sm font-medium text-[#111F19] dark:text-[#ECF5F0]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('profile');
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/70 hover:text-emerald-800 dark:hover:text-emerald-300 active:bg-emerald-100 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <User className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Farm Profile</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('settings');
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/70 hover:text-emerald-800 dark:hover:text-emerald-300 active:bg-emerald-100 flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Settings &amp; Preferences</span>
                </button>
              </div>

              <div className="border-t border-emerald-100 dark:border-emerald-800/70 pt-1">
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
