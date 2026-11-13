import React from 'react';
import { AppView } from '../types';
import {
  LayoutGrid,
  ClipboardList,
  Calendar,
  Stethoscope,
  CheckSquare,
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
  // If mobile drawer is open, hide bottom nav completely to prevent floating conflict
  if (isDrawerOpen) {
    return null;
  }

  return (
    <nav
      aria-label="Mobile Navigation"
      className="no-print md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#F4FBF7]/95 dark:bg-[#0C1D17]/95 backdrop-blur-md border-t-2 border-emerald-500/25 dark:border-emerald-800/60 px-2 py-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around shadow-lg transition-colors duration-200"
    >
      {/* 1. Dashboard */}
      <button
        type="button"
        id="btn-mobile-nav-dashboard"
        onClick={() => setActiveTab('dashboard')}
        className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
          activeTab === 'dashboard'
            ? 'bg-emerald-600 text-white font-semibold shadow-sm shadow-emerald-600/30 ring-1 ring-emerald-400/50'
            : 'text-[#43574D] dark:text-[#A9C2B6] hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/50 font-normal'
        }`}
      >
        <LayoutGrid className="w-5 h-5 mb-0.5" strokeWidth={activeTab === 'dashboard' ? 2.1 : 1.8} />
        <span className="text-xs leading-tight">Dashboard</span>
      </button>

      {/* 2. Herd Records */}
      <button
        type="button"
        id="btn-mobile-nav-records"
        onClick={() => setActiveTab('records')}
        className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
          activeTab === 'records'
            ? 'bg-emerald-600 text-white font-semibold shadow-sm shadow-emerald-600/30 ring-1 ring-emerald-400/50'
            : 'text-[#43574D] dark:text-[#A9C2B6] hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/50 font-normal'
        }`}
      >
        <ClipboardList className="w-5 h-5 mb-0.5" strokeWidth={activeTab === 'records' ? 2.1 : 1.8} />
        <span className="text-xs leading-tight">Herd</span>
      </button>

      {/* 3. Breeding Management */}
      <button
        type="button"
        id="btn-mobile-nav-breeding"
        onClick={() => setActiveTab('breeding_estimator')}
        className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
          activeTab === 'breeding_estimator'
            ? 'bg-emerald-600 text-white font-semibold shadow-sm shadow-emerald-600/30 ring-1 ring-emerald-400/50'
            : 'text-[#43574D] dark:text-[#A9C2B6] hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/50 font-normal'
        }`}
      >
        <Calendar className="w-5 h-5 mb-0.5" strokeWidth={activeTab === 'breeding_estimator' ? 2.1 : 1.8} />
        <span className="text-xs leading-tight">Breeding</span>
      </button>

      {/* 4. Veterinary & Health */}
      <button
        type="button"
        id="btn-mobile-nav-health"
        onClick={() => setActiveTab('health_vet')}
        className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
          activeTab === 'health_vet'
            ? 'bg-emerald-600 text-white font-semibold shadow-sm shadow-emerald-600/30 ring-1 ring-emerald-400/50'
            : 'text-[#43574D] dark:text-[#A9C2B6] hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/50 font-normal'
        }`}
      >
        <Stethoscope className="w-5 h-5 mb-0.5" strokeWidth={activeTab === 'health_vet' ? 2.1 : 1.8} />
        <span className="text-xs leading-tight">Health</span>
      </button>

      {/* 5. Tasks */}
      <button
        type="button"
        id="btn-mobile-nav-tasks"
        onClick={() => setActiveTab('tasks')}
        className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all min-w-[50px] min-h-[44px] cursor-pointer ${
          activeTab === 'tasks'
            ? 'bg-emerald-600 text-white font-semibold shadow-sm shadow-emerald-600/30 ring-1 ring-emerald-400/50'
            : 'text-[#43574D] dark:text-[#A9C2B6] hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-100/60 dark:hover:bg-emerald-950/50 font-normal'
        }`}
      >
        <CheckSquare className="w-5 h-5 mb-0.5" strokeWidth={activeTab === 'tasks' ? 2.1 : 1.8} />
        <span className="text-xs leading-tight">Tasks</span>
      </button>
    </nav>
  );
};
