import React, { useState, useRef, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { formatActiveDurationCompact } from '../utils/dateHelper';
import { AppView } from '../types';
import {
  Bell,
  Menu,
  ChevronDown,
  User,
  Settings,
  LogOut,
  RotateCcw,
  Search,
  Calendar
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
  const { farmName, user, daysActive, logout, isDemoMode, resetToSampleData } = useFarm();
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

  const displayName = user?.owner_name || user?.manager_name || 'Farmer';
  const displayFarmName = farmName || user?.farm_name || 'Smart Goat Farm';

  return (
    <header className="no-print sticky top-0 z-30 h-16 w-full bg-white dark:bg-stone-900 border-b border-stone-200 dark:border-stone-800 px-3 sm:px-6 flex items-center justify-between shadow-2xs transition-colors">
      {/* Left: Farm Photo + Hamburger Toggle + Farm Name + Duration Badge */}
      <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
        {/* Hamburger Toggle Button */}
        {onToggleSidebar && (
          <button
            type="button"
            id="btn-header-sidebar-toggle"
            onClick={onToggleSidebar}
            className="p-2 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
            title="Toggle Navigation Menu"
            aria-label="Toggle Navigation Menu"
          >
            <Menu className="w-5 h-5 text-stone-700 dark:text-stone-300" strokeWidth={2.2} />
          </button>
        )}

        {/* Farm Photo / Logo */}
        <div className="w-10 h-10 rounded-xl overflow-hidden border border-stone-200 dark:border-stone-700 shadow-2xs shrink-0 bg-stone-100 dark:bg-stone-800">
          <img
            src={user?.logo_url || '/app.png'}
            alt={displayFarmName}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Farm Name & Duration Badge */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <h1 className="text-base sm:text-lg lg:text-xl font-extrabold text-stone-900 dark:text-stone-100 tracking-tight truncate leading-none">
            {displayFarmName}
          </h1>

          {/* Duration Active Badge */}
          <span
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700 whitespace-nowrap shadow-2xs shrink-0"
            title={`${daysActive} days recorded`}
          >
            <Calendar className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400" />
            <span>{formatActiveDurationCompact(daysActive)} active</span>
          </span>
        </div>
      </div>

      {/* Right: Quick Search + Notification Bell + Profile Avatar */}
      <div className="flex items-center gap-2 sm:gap-3.5">
        {/* Quick Search Button */}
        <button
          type="button"
          onClick={onOpenSearchModal}
          className="p-2 text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
          title="Search (Press / or ⌘K)"
        >
          <Search className="w-5 h-5" />
        </button>

        {/* Notification Bell with Badge */}
        <button
          type="button"
          id="btn-top-notifications"
          onClick={onOpenNotificationModal}
          className="relative p-2 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 rounded-lg transition-colors cursor-pointer"
          title="Notifications"
        >
          <Bell className="w-5 h-5 text-stone-700 dark:text-stone-300" />
          {todayNotificationCount > 0 && (
            <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full text-xs font-bold bg-amber-500 text-stone-950 flex items-center justify-center leading-none shadow-2xs">
              {todayNotificationCount}
            </span>
          )}
        </button>

        {/* Profile Avatar + "Hi, Owner" + Chevron Down */}
        <div className="relative" ref={profileMenuRef}>
          <button
            type="button"
            id="btn-header-profile-menu"
            onClick={() => setIsProfileMenuOpen(prev => !prev)}
            className="flex items-center gap-2 py-1 px-1.5 sm:px-2 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            aria-expanded={isProfileMenuOpen}
          >
            {/* Circular Avatar */}
            <div className="w-8 h-8 rounded-full overflow-hidden border border-stone-200 dark:border-stone-700 shrink-0 bg-stone-200 dark:bg-stone-700">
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
            <span className="text-sm font-semibold text-stone-800 dark:text-stone-200 hidden sm:inline whitespace-nowrap">
              Hi, {displayName}
            </span>

            {/* Chevron Down */}
            <ChevronDown className={`w-3.5 h-3.5 text-stone-500 dark:text-stone-400 transition-transform ${isProfileMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Profile Dropdown Menu */}
          {isProfileMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-stone-900 border border-slate-200 dark:border-stone-800 rounded-xl shadow-lg py-1.5 z-50 animate-in fade-in">
              <div className="px-4 py-2 border-b border-slate-100 dark:border-stone-800">
                <p className="text-xs text-slate-500 dark:text-stone-400">Signed in as</p>
                <p className="text-sm font-bold text-[#0c2340] dark:text-white truncate">
                  {displayName}
                </p>
                <p className="text-xs text-slate-400 dark:text-stone-500 truncate">
                  {user?.email || 'farm@caprasense.com'}
                </p>
              </div>

              <div className="py-1 text-xs sm:text-sm font-medium text-slate-700 dark:text-stone-300">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('profile');
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-stone-800 flex items-center gap-2 cursor-pointer"
                >
                  <User className="w-4 h-4 text-slate-500" />
                  <span>Farm Profile</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('settings');
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-stone-800 flex items-center gap-2 cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-slate-500" />
                  <span>Settings &amp; Preferences</span>
                </button>

                {isDemoMode && (
                  <button
                    type="button"
                    onClick={() => {
                      resetToSampleData();
                      setIsProfileMenuOpen(false);
                    }}
                    className="w-full px-4 py-2 text-left hover:bg-slate-50 dark:hover:bg-stone-800 flex items-center gap-2 text-amber-700 dark:text-amber-400 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset Demo Data</span>
                  </button>
                )}
              </div>

              <div className="border-t border-slate-100 dark:border-stone-800 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileMenuOpen(false);
                    logout();
                  }}
                  className="w-full px-4 py-2 text-left text-xs sm:text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center gap-2 cursor-pointer font-semibold"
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
