import React from 'react';
import { useFarm } from '../context/FarmContext';
import { AppView } from '../types';
import {
  LayoutGrid,
  ClipboardList,
  Calendar,
  Stethoscope,
  CheckSquare,
  Package
} from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: AppView;
  setActiveTab: (tab: AppView) => void;
  isDrawerOpen?: boolean;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  setActiveTab,
  isDrawerOpen = false,
}) => {
  const { activeRole } = useFarm();

  // If mobile drawer is open, hide bottom nav completely to prevent floating conflict
  if (isDrawerOpen) {
    return null;
  }

  // Staff simplified bottom nav
  if (activeRole === 'Staff') {
    return (
      <nav
        aria-label="Mobile Navigation"
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#1A1A18]/95 backdrop-blur-md border-t border-[#E3E1D8] dark:border-[#2D2D29] px-2 py-1 flex items-center justify-around shadow-lg transition-colors duration-200"
      >
        {/* 1. Daily Tasks */}
        <button
          type="button"
          id="btn-mobile-nav-tasks"
          onClick={() => setActiveTab('tasks')}
          className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
            activeTab === 'tasks'
              ? 'text-[#0F6E56] dark:text-[#5DCAA5] font-medium bg-[#E7F4EE] dark:bg-[#04342C] shadow-2xs ring-1 ring-[#1D9E75]/25 dark:ring-[#5DCAA5]/30'
              : 'text-[#5F5E5A] dark:text-[#B4B2A9] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5]'
          }`}
        >
          <CheckSquare className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
          <span className="text-xs leading-tight">Tasks</span>
        </button>

        {/* 2. Herd Records */}
        <button
          type="button"
          id="btn-mobile-nav-records"
          onClick={() => setActiveTab('records')}
          className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
            activeTab === 'records'
              ? 'text-[#0F6E56] dark:text-[#5DCAA5] font-medium bg-[#E7F4EE] dark:bg-[#04342C] shadow-2xs ring-1 ring-[#1D9E75]/25 dark:ring-[#5DCAA5]/30'
              : 'text-[#5F5E5A] dark:text-[#B4B2A9] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5]'
          }`}
        >
          <ClipboardList className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
          <span className="text-xs leading-tight">Animals</span>
        </button>

        {/* 3. Feed & Supply */}
        <button
          type="button"
          id="btn-mobile-nav-feed"
          onClick={() => setActiveTab('feed_supply')}
          className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
            activeTab === 'feed_supply'
              ? 'text-[#0F6E56] dark:text-[#5DCAA5] font-medium bg-[#E7F4EE] dark:bg-[#04342C] shadow-2xs ring-1 ring-[#1D9E75]/25 dark:ring-[#5DCAA5]/30'
              : 'text-[#5F5E5A] dark:text-[#B4B2A9] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5]'
          }`}
        >
          <Package className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
          <span className="text-xs leading-tight">Feeding</span>
        </button>

        {/* 4. Veterinary & Health */}
        <button
          type="button"
          id="btn-mobile-nav-health"
          onClick={() => setActiveTab('health_vet')}
          className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
            activeTab === 'health_vet'
              ? 'text-[#0F6E56] dark:text-[#5DCAA5] font-medium bg-[#E7F4EE] dark:bg-[#04342C] shadow-2xs ring-1 ring-[#1D9E75]/25 dark:ring-[#5DCAA5]/30'
              : 'text-[#5F5E5A] dark:text-[#B4B2A9] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5]'
          }`}
        >
          <Stethoscope className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
          <span className="text-xs leading-tight">Health</span>
        </button>

        {/* 5. Breeding */}
        <button
          type="button"
          id="btn-mobile-nav-breeding"
          onClick={() => setActiveTab('breeding_estimator')}
          className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
            activeTab === 'breeding_estimator'
              ? 'text-[#0F6E56] dark:text-[#5DCAA5] font-medium bg-[#E7F4EE] dark:bg-[#04342C] shadow-2xs ring-1 ring-[#1D9E75]/25 dark:ring-[#5DCAA5]/30'
              : 'text-[#5F5E5A] dark:text-[#B4B2A9] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5]'
          }`}
        >
          <Calendar className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
          <span className="text-xs leading-tight">Breeding</span>
        </button>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Mobile Navigation"
      className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#1A1A18]/95 backdrop-blur-md border-t border-[#E3E1D8] dark:border-[#2D2D29] px-2 py-1 flex items-center justify-around shadow-lg transition-colors duration-200"
    >
      {/* 1. Dashboard */}
      <button
        type="button"
        id="btn-mobile-nav-dashboard"
        onClick={() => setActiveTab('dashboard')}
        className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
          activeTab === 'dashboard'
            ? 'text-[#0F6E56] dark:text-[#5DCAA5] font-medium bg-[#E7F4EE] dark:bg-[#04342C] shadow-2xs ring-1 ring-[#1D9E75]/25 dark:ring-[#5DCAA5]/30 active:bg-[#085041]/15 dark:active:bg-[#085041]/50'
            : 'text-[#5F5E5A] dark:text-[#B4B2A9] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5] hover:bg-[#E7F4EE]/40 dark:hover:bg-[#04342C]/30 active:bg-[#085041]/10 active:text-[#085041] font-normal'
        }`}
      >
        <LayoutGrid className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
        <span className="text-xs leading-tight">Dashboard</span>
      </button>

      {/* 2. Herd Records */}
      <button
        type="button"
        id="btn-mobile-nav-records"
        onClick={() => setActiveTab('records')}
        className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
          activeTab === 'records'
            ? 'text-[#0F6E56] dark:text-[#5DCAA5] font-medium bg-[#E7F4EE] dark:bg-[#04342C] shadow-2xs ring-1 ring-[#1D9E75]/25 dark:ring-[#5DCAA5]/30 active:bg-[#085041]/15 dark:active:bg-[#085041]/50'
            : 'text-[#5F5E5A] dark:text-[#B4B2A9] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5] hover:bg-[#E7F4EE]/40 dark:hover:bg-[#04342C]/30 active:bg-[#085041]/10 active:text-[#085041] font-normal'
        }`}
      >
        <ClipboardList className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
        <span className="text-xs leading-tight">Herd</span>
      </button>

      {/* 3. Breeding Management */}
      <button
        type="button"
        id="btn-mobile-nav-breeding"
        onClick={() => setActiveTab('breeding_estimator')}
        className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
          activeTab === 'breeding_estimator'
            ? 'text-[#0F6E56] dark:text-[#5DCAA5] font-medium bg-[#E7F4EE] dark:bg-[#04342C] shadow-2xs ring-1 ring-[#1D9E75]/25 dark:ring-[#5DCAA5]/30 active:bg-[#085041]/15 dark:active:bg-[#085041]/50'
            : 'text-[#5F5E5A] dark:text-[#B4B2A9] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5] hover:bg-[#E7F4EE]/40 dark:hover:bg-[#04342C]/30 active:bg-[#085041]/10 active:text-[#085041] font-normal'
        }`}
      >
        <Calendar className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
        <span className="text-xs leading-tight">Breeding</span>
      </button>

      {/* 4. Veterinary & Health */}
      <button
        type="button"
        id="btn-mobile-nav-health"
        onClick={() => setActiveTab('health_vet')}
        className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
          activeTab === 'health_vet'
            ? 'text-[#0F6E56] dark:text-[#5DCAA5] font-medium bg-[#E7F4EE] dark:bg-[#04342C] shadow-2xs ring-1 ring-[#1D9E75]/25 dark:ring-[#5DCAA5]/30 active:bg-[#085041]/15 dark:active:bg-[#085041]/50'
            : 'text-[#5F5E5A] dark:text-[#B4B2A9] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5] hover:bg-[#E7F4EE]/40 dark:hover:bg-[#04342C]/30 active:bg-[#085041]/10 active:text-[#085041] font-normal'
        }`}
      >
        <Stethoscope className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
        <span className="text-xs leading-tight">Health</span>
      </button>

      {/* 5. Tasks */}
      <button
        type="button"
        id="btn-mobile-nav-tasks"
        onClick={() => setActiveTab('tasks')}
        className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
          activeTab === 'tasks'
            ? 'text-[#0F6E56] dark:text-[#5DCAA5] font-medium bg-[#E7F4EE] dark:bg-[#04342C] shadow-2xs ring-1 ring-[#1D9E75]/25 dark:ring-[#5DCAA5]/30 active:bg-[#085041]/15 dark:active:bg-[#085041]/50'
            : 'text-[#5F5E5A] dark:text-[#B4B2A9] hover:text-[#0F6E56] dark:hover:text-[#5DCAA5] hover:bg-[#E7F4EE]/40 dark:hover:bg-[#04342C]/30 active:bg-[#085041]/10 active:text-[#085041] font-normal'
        }`}
      >
        <CheckSquare className="w-5 h-5 mb-0.5" strokeWidth={1.8} />
        <span className="text-xs leading-tight">Tasks</span>
      </button>
    </nav>
  );
};
