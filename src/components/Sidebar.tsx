import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import {
  LayoutGrid,
  ClipboardList,
  CheckSquare,
  RotateCcw,
  Calendar,
  Stethoscope,
  X,
  TrendingUp,
  Package,
  Settings,
  ChevronRight,
  ChevronDown,
  LucideIcon
} from 'lucide-react';
import { AppView } from '../types';

interface SidebarProps {
  activeTab: AppView;
  setActiveTab: (tab: AppView, subTab?: string) => void;
  onOpenAddModal?: () => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  onOpenNotificationModal?: () => void;
  todayNotificationCount?: number;
  dueGoatsCount?: number;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  activeSubTab?: string;
}

interface NavSubItem {
  id: string;
  label: string;
}

interface NavGroupItem {
  id: AppView;
  label: string;
  icon: LucideIcon;
  badge?: string;
  subItems?: NavSubItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  mobileOpen,
  setMobileOpen,
  todayNotificationCount = 0,
  dueGoatsCount = 0,
  isCollapsed = false,
  activeSubTab,
}) => {
  const { farmName, isDemoMode, resetToSampleData, feeds, medications } = useFarm();

  const lowStockCount =
    (feeds?.filter(f => f.quantity <= f.min_threshold).length || 0) +
    (medications?.filter(m => m.quantity <= m.min_threshold).length || 0);

  // Track expanded state of group menus (default: active tab's group is open)
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    breeding_estimator: true,
    records: false,
    health_vet: false,
    feed_supply: false,
    reports: false,
  });

  // Keep active group expanded when activeTab changes
  useEffect(() => {
    if (activeTab) {
      setExpandedGroups(prev => ({
        ...prev,
        [activeTab]: true,
      }));
    }
  }, [activeTab]);

  const toggleGroup = (groupId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedGroups(prev => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  // Hierarchical Navigation matching user requested arrangement:
  // Dashboard & Settings are defined direct items; operational areas are expandable with sub-pages!
  const navItems: NavGroupItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutGrid,
    },
    {
      id: 'records',
      label: 'Herd Records',
      icon: ClipboardList,
      subItems: [
        { id: 'goats', label: 'Goats Registry' },
        { id: 'kids', label: 'Kids' },
        { id: 'workers', label: 'Farm Staffs' },
      ],
    },
    {
      id: 'breeding_estimator',
      label: 'Breeding Management',
      icon: Calendar,
      badge: dueGoatsCount > 0 ? `${dueGoatsCount} Due` : undefined,
      subItems: [
        { id: 'pre_breeding', label: 'Pre-Breeding Preparation' },
        { id: 'mating_breeding', label: 'Mating & Breeding' },
        { id: 'pregnancy_kidding', label: 'Pregnancy & Kidding' },
      ],
    },
    {
      id: 'health_vet',
      label: 'Health & Vet',
      icon: Stethoscope,
      subItems: [
        { id: 'checkups', label: 'Health Check ups' },
        { id: 'vaccinations', label: 'Vaccination Schedule' },
        { id: 'treatments', label: 'Medical Treatment' },
        { id: 'mortality', label: 'Mortality' },
      ],
    },
    {
      id: 'feed_supply',
      label: 'Feed & Supply',
      icon: Package,
      badge: lowStockCount > 0 ? `${lowStockCount} Low` : undefined,
      subItems: [
        { id: 'feeds', label: 'Feed Stockpile' },
        { id: 'meds', label: 'Medication Inventory' },
      ],
    },
    {
      id: 'reports',
      label: 'Financials & Reports',
      icon: TrendingUp,
      subItems: [
        { id: 'sales', label: 'Sales Records' },
        { id: 'expenses', label: 'Expenses' },
        { id: 'analytical', label: 'Analytical Reports' },
      ],
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: CheckSquare,
      badge: todayNotificationCount > 0 ? `${todayNotificationCount}` : undefined,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={() => setMobileOpen(false)}
          className="no-print fixed inset-0 bg-stone-950/70 z-40 md:hidden backdrop-blur-xs transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation Drawer styled with system default neutral colors */}
      <aside
        aria-label="Application Navigation"
        className={`no-print fixed top-16 bottom-0 left-0 z-40 w-64 max-w-[85vw] bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 flex flex-col justify-between border-r border-stone-200 dark:border-stone-800 transition-transform duration-300 ease-in-out select-none ${
          mobileOpen
            ? 'translate-x-0 shadow-2xl'
            : isCollapsed
            ? '-translate-x-full'
            : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Navigation Items List */}
        <div className="flex-1 overflow-y-auto py-2 space-y-0.5 scrollbar-thin scrollbar-thumb-stone-200 dark:scrollbar-thumb-stone-800">
          {navItems.map(item => {
            const hasSub = item.subItems && item.subItems.length > 0;
            const isParentActive = activeTab === item.id;
            const isExpanded = expandedGroups[item.id] ?? false;
            const Icon = item.icon;

            return (
              <div key={item.id} className="w-full">
                {/* Main Item Row */}
                <button
                  type="button"
                  id={`nav-item-${item.id}`}
                  onClick={() => {
                    if (hasSub) {
                      // Toggle expand and navigate to first subItem if not on this section
                      if (!isParentActive) {
                        setActiveTab(item.id, item.subItems![0].id);
                        setExpandedGroups(prev => ({ ...prev, [item.id]: true }));
                      } else {
                        setExpandedGroups(prev => ({ ...prev, [item.id]: !prev[item.id] }));
                      }
                    } else {
                      setActiveTab(item.id);
                      setMobileOpen(false);
                    }
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors cursor-pointer text-sm sm:text-[15px] ${
                    isParentActive
                      ? 'bg-stone-100 dark:bg-stone-800 text-stone-900 dark:text-white font-semibold'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-50 dark:hover:bg-stone-850 font-normal'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Icon className={`w-5 h-5 shrink-0 ${isParentActive ? 'text-stone-900 dark:text-white' : 'text-stone-400 dark:text-stone-500'}`} strokeWidth={1.8} />
                    <span className="truncate">{item.label}</span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.badge && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500 text-stone-950 leading-none">
                        {item.badge}
                      </span>
                    )}

                    {hasSub && (
                      <span
                        onClick={(e) => toggleGroup(item.id, e)}
                        className="p-1 hover:bg-stone-200/60 dark:hover:bg-stone-700/60 rounded transition-transform"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-stone-400 dark:text-stone-500" strokeWidth={2} />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-stone-400 dark:text-stone-500" strokeWidth={2} />
                        )}
                      </span>
                    )}
                  </div>
                </button>

                {/* Sub-Items */}
                {hasSub && isExpanded && (
                  <div className="bg-stone-50/70 dark:bg-stone-950/40 py-1 border-y border-stone-100 dark:border-stone-800/80">
                    {item.subItems!.map(sub => {
                      const isSubActive = isParentActive && activeSubTab === sub.id;

                      return (
                        <button
                          key={sub.id}
                          type="button"
                          id={`nav-sub-${item.id}-${sub.id}`}
                          onClick={() => {
                            setActiveTab(item.id, sub.id);
                            setMobileOpen(false);
                          }}
                          className={`w-full flex items-center pl-11 pr-4 py-2 text-left text-xs sm:text-sm transition-colors cursor-pointer ${
                            isSubActive
                              ? 'bg-stone-200/70 dark:bg-stone-800 text-stone-950 dark:text-white font-semibold border-l-3 border-stone-900 dark:border-stone-100 shadow-2xs'
                              : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100/60 dark:hover:bg-stone-800/50 font-normal'
                          }`}
                        >
                          <span className="truncate">{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Section: Reset Data (Demo only) & Footer Copyright */}
        <div className="border-t border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-900/60 p-3.5 shrink-0 space-y-2">
          {isDemoMode && (
            <button
              type="button"
              onClick={resetToSampleData}
              title="Reset Sample Records"
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 text-xs sm:text-sm font-medium transition-colors cursor-pointer border border-stone-200 dark:border-stone-700 shadow-2xs"
            >
              <RotateCcw className="w-4 h-4 text-stone-500 dark:text-stone-400" />
              <span>Reset Sample Records</span>
            </button>
          )}

          <div className="px-1 text-xs text-stone-400 dark:text-stone-500 font-mono truncate">
            &copy; 2026 &ndash; {farmName || 'Smart Goat Manager'}
          </div>
        </div>
      </aside>
    </>
  );
};
