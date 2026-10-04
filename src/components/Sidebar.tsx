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
  alertsByView?: Record<string, number>;
  alertsBySubTab?: Record<string, number>;
}

interface NavSubItem {
  id: string;
  label: string;
}

interface NavGroupItem {
  id: AppView;
  label: string;
  icon: LucideIcon;
  subItems?: NavSubItem[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  mobileOpen,
  setMobileOpen,
  isCollapsed = false,
  activeSubTab,
}) => {
  const { farmName, isDemoMode, resetToSampleData } = useFarm();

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

  // Clean navigation hierarchy without number badges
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
          className="no-print fixed inset-0 bg-black/60 z-40 md:hidden backdrop-blur-xs transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Dark Themed Navigation Drawer (contrasting distinct from light page, matching reference screenshot) */}
      <aside
        aria-label="Application Navigation"
        className={`no-print fixed top-16 bottom-0 left-0 z-40 w-64 max-w-[85vw] bg-[#04342C] text-[#E7F4EE] flex flex-col justify-between border-r border-[#085041] transition-transform duration-300 ease-in-out select-none shadow-xl ${
          mobileOpen
            ? 'translate-x-0 shadow-2xl'
            : isCollapsed
            ? '-translate-x-full'
            : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Mobile Header Inside Drawer */}
        {mobileOpen && (
          <div className="flex md:hidden items-center justify-between px-4 py-3 border-b border-[#085041] bg-[#02241E]">
            <span className="text-xs font-medium uppercase tracking-wider text-[#5DCAA5]">
              Navigation
            </span>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1.5 rounded-lg text-[#C3E6D6] hover:bg-[#085041] hover:text-white transition-colors cursor-pointer"
              aria-label="Close Navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Items List */}
        <div className="flex-1 overflow-y-auto py-2 space-y-0.5 scrollbar-thin scrollbar-thumb-[#085041]">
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
                  className={`group w-full flex items-center justify-between px-4 py-3 text-left transition-colors cursor-pointer text-sm ${
                    isParentActive
                      ? 'bg-[#0F6E56] text-white font-medium shadow-xs'
                      : 'text-[#E7F4EE]/90 hover:text-white hover:bg-[#085041] active:bg-[#02241E] font-normal'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Icon
                      className={`w-5 h-5 shrink-0 transition-colors ${
                        isParentActive ? 'text-white' : 'text-[#5DCAA5] group-hover:text-white'
                      }`}
                      strokeWidth={1.8}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>

                  {hasSub && (
                    <span
                      onClick={(e) => toggleGroup(item.id, e)}
                      className={`p-1 rounded-md transition-colors ${
                        isParentActive
                          ? 'text-white hover:bg-black/15'
                          : 'text-[#5DCAA5]/70 group-hover:text-white hover:bg-[#04342C]'
                      }`}
                      title={isExpanded ? 'Collapse' : 'Expand'}
                    >
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" strokeWidth={2} />
                      ) : (
                        <ChevronRight className="w-4 h-4" strokeWidth={2} />
                      )}
                    </span>
                  )}
                </button>

                {/* Sub-Items Tray (darker inset tray underneath active or expanded parent) */}
                {hasSub && isExpanded && (
                  <div className="bg-[#02241E] py-1 border-y border-[#085041]/60">
                    {item.subItems!.map(sub => {
                      const isSubActive =
                        isParentActive &&
                        (activeSubTab === sub.id ||
                          (activeSubTab === 'analytics' && sub.id === 'analytical') ||
                          (activeSubTab === 'analytical' && sub.id === 'analytics'));

                      return (
                        <button
                          key={sub.id}
                          type="button"
                          id={`nav-sub-${item.id}-${sub.id}`}
                          onClick={() => {
                            setActiveTab(item.id, sub.id);
                            setMobileOpen(false);
                          }}
                          className={`group w-full flex items-center pl-[50px] pr-4 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                            isSubActive
                              ? 'bg-[#0F6E56] text-white font-medium border-l-4 border-l-[#5DCAA5] shadow-xs'
                              : 'text-white hover:bg-[#085041] hover:text-white font-normal'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 mr-2.5 transition-colors ${
                              isSubActive ? 'bg-[#5DCAA5]' : 'bg-[#5DCAA5]/40 group-hover:bg-white'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate text-white">{sub.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom Section: Reset Data (Demo only) & Footer Copyright matching screenshot */}
        <div className="border-t border-[#085041] bg-[#02241E] p-3 shrink-0 space-y-2">
          {isDemoMode && (
            <button
              type="button"
              onClick={resetToSampleData}
              title="Reset Sample Records"
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[#085041] hover:bg-[#0F6E56] text-[#E7F4EE] hover:text-white text-xs font-medium transition-colors cursor-pointer border border-[#1D9E75]/30 shadow-2xs"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#5DCAA5]" />
              <span>Reset Sample Records</span>
            </button>
          )}

          <div className="px-1 text-[11px] text-[#5DCAA5]/70 font-mono truncate">
            &copy; 2026 &ndash; {farmName || 'Smart Goat Manager'}
          </div>
        </div>
      </aside>
    </>
  );
};
