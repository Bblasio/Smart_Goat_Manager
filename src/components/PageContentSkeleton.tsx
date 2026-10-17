import React from 'react';
import { AppView } from '../types';
import {
  LayoutDashboard,
  ClipboardList,
  Wheat,
  Dna,
  FolderKanban,
  Stethoscope,
  TrendingUp,
  Settings,
  Loader2,
} from 'lucide-react';

interface PageContentSkeletonProps {
  targetTab: AppView;
}

export const PageContentSkeleton: React.FC<PageContentSkeletonProps> = ({ targetTab }) => {
  const getTabMeta = (tab: AppView) => {
    switch (tab) {
      case 'dashboard':
        return {
          title: 'Farm Overview & Live Analytics',
          category: 'Dashboard',
          icon: LayoutDashboard,
          hint: 'Loading livestock metrics, weight trends & financial health...',
        };
      case 'tasks':
        return {
          title: 'Tasks & Operational Schedules',
          category: 'Operations',
          icon: ClipboardList,
          hint: 'Loading scheduled farm tasks, feeding & health reminders...',
        };
      case 'feed_supply':
        return {
          title: 'Feed & Stockpile Inventory',
          category: 'Nutrition',
          icon: Wheat,
          hint: 'Loading silo stockpiles, forage rations & medication supplies...',
        };
      case 'breeding_estimator':
        return {
          title: 'Breeding & Gestation Predictor',
          category: 'Breeding',
          icon: Dna,
          hint: 'Calculating gestation milestones, kidding countdowns & dam history...',
        };
      case 'records':
        return {
          title: 'Herd & Farm Records',
          category: 'Livestock Registry',
          icon: FolderKanban,
          hint: 'Loading herd census, kid nursery roster & pedigree data...',
        };
      case 'health_vet':
        return {
          title: 'Veterinary Records & Clinical Healthcare',
          category: 'Healthcare',
          icon: Stethoscope,
          hint: 'Loading clinical logs, quarantine alerts & vaccine protocol...',
        };
      case 'reports':
        return {
          title: 'Farm Intelligence & Financial Forecasts',
          category: 'Analytics',
          icon: TrendingUp,
          hint: 'Compiling financial ledger, revenue velocity & yield projections...',
        };
      case 'settings':
      case 'profile':
      default:
        return {
          title: 'Settings & Farm Profile',
          category: 'System Defaults',
          icon: Settings,
          hint: 'Loading farm preferences, currency units & system configuration...',
        };
    }
  };

  const meta = getTabMeta(targetTab);
  const IconComponent = meta.icon;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-in fade-in duration-200 select-none pb-16">
      {/* Top Velocity Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-stone-200/50 dark:bg-stone-800/50 overflow-hidden z-50 pointer-events-none">
        <div className="h-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-300 w-full animate-shimmer" />
      </div>

      {/* Dynamic Header Skeleton matching user screenshot */}
      <div className="pb-3 border-b border-stone-200/80 dark:border-stone-800/80">
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <IconComponent className="w-4 h-4 shrink-0" />
          <span>{meta.category}</span>
          <span className="text-stone-300 dark:text-stone-700">·</span>
          {/* Calibrated 0.8s spinner turn per user rule */}
          <span className="inline-flex items-center gap-1.5 text-stone-500 dark:text-stone-400 font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin-calibrated text-emerald-600 dark:text-emerald-400" />
            <span>Loading content</span>
          </span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100 mt-1">
          {meta.title}
        </h1>
        <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
          {meta.hint}
        </p>

        {/* 2 Pills below header matching screenshot */}
        <div className="flex items-center gap-2.5 mt-3">
          <div className="h-8 w-24 rounded-xl bg-stone-200 dark:bg-stone-800 animate-shimmer" />
          <div className="h-8 w-32 rounded-xl bg-emerald-500/20 dark:bg-emerald-950/40 border border-emerald-300/40 dark:border-emerald-800/40 animate-shimmer" />
        </div>
      </div>

      {/* Hero Welcome Card Skeleton matching screenshot */}
      <div className="p-5 sm:p-6 rounded-3xl bg-stone-100/90 dark:bg-stone-900/80 border border-stone-200 dark:border-stone-800 space-y-4 animate-shimmer">
        <div className="h-5 w-3/5 max-w-md bg-stone-300/80 dark:bg-stone-700 rounded-lg" />
        <div className="h-3.5 w-4/5 max-w-lg bg-stone-200 dark:bg-stone-800 rounded-md" />
        <div className="flex gap-2.5 pt-1">
          <div className="h-8 w-28 rounded-xl bg-stone-300/80 dark:bg-stone-700" />
          <div className="h-8 w-28 rounded-xl bg-emerald-500/25 dark:bg-emerald-900/40" />
        </div>
      </div>

      {/* 2x2 Metric Cards Grid strictly matching screenshot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {[1, 2, 3, 4].map(i => (
          <div
            key={i}
            className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs flex items-center justify-between gap-4 animate-shimmer"
          >
            <div className="space-y-2 flex-1">
              <div className="h-3.5 w-28 bg-stone-200 dark:bg-stone-800 rounded" />
              <div className="h-7 w-20 bg-stone-300 dark:bg-stone-700 rounded-md" />
              <div className="h-3 w-36 bg-stone-100 dark:bg-stone-850 rounded" />
            </div>
            <div className="w-9 h-9 rounded-xl bg-stone-200 dark:bg-stone-800 shrink-0" />
          </div>
        ))}
      </div>

      {/* Bottom Chart / Analytics Card Skeleton matching screenshot */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 space-y-4 shadow-xs animate-shimmer">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1.5 flex-1">
            <div className="h-4 w-44 bg-stone-300 dark:bg-stone-700 rounded" />
            <div className="h-3 w-64 bg-stone-200 dark:bg-stone-800 rounded" />
          </div>
          <div className="h-7 w-24 bg-stone-200 dark:bg-stone-800 rounded-xl shrink-0" />
        </div>

        {/* Bar chart skeleton bars */}
        <div className="h-48 rounded-2xl bg-stone-50 dark:bg-stone-850/60 p-4 flex items-end gap-3 sm:gap-4 border border-stone-100 dark:border-stone-800">
          {[35, 55, 45, 70, 60, 85, 75, 95].map((h, idx) => (
            <div
              key={idx}
              className="flex-1 bg-stone-200 dark:bg-stone-700/70 rounded-t-lg transition-all"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
