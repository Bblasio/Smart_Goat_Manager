import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { formatActiveDuration, formatActiveDurationCompact } from '../utils/dateHelper';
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
  ChevronLeft,
  LucideIcon,
  Phone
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
  kiddingDueCount?: number;
  matingTodayCount?: number;
  vaccineTodayCount?: number;
  treatmentTodayCount?: number;
  tasksAlertsCount?: number;
  feedAlertsCount?: number;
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
  onToggleCollapse,
  activeSubTab,
  kiddingDueCount = 0,
  matingTodayCount = 0,
  vaccineTodayCount = 0,
  treatmentTodayCount = 0,
  tasksAlertsCount = 0,
  feedAlertsCount = 0,
}) => {
  const { farmName, user, daysActive, isDemoMode, resetToSampleData } = useFarm();

  // Track expanded state of group menus (default: all groups minimized like other pages)
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    breeding_estimator: false,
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

  const getItemAlertCount = (id: AppView): number => {
    if (id === 'breeding_estimator') return (kiddingDueCount || 0) + (matingTodayCount || 0);
    if (id === 'health_vet') return (vaccineTodayCount || 0) + (treatmentTodayCount || 0);
    if (id === 'tasks') return tasksAlertsCount || 0;
    if (id === 'feed_supply') return feedAlertsCount || 0;
    return 0;
  };

  const getSubItemAlertText = (parentId: AppView, subId: string): string | null => {
    if (parentId === 'breeding_estimator') {
      if (subId === 'pregnancy_kidding' && kiddingDueCount > 0) return `${kiddingDueCount}`;
      if (subId === 'mating_breeding' && matingTodayCount > 0) return `${matingTodayCount}`;
    }
    if (parentId === 'health_vet') {
      if (subId === 'vaccinations' && vaccineTodayCount > 0) return `${vaccineTodayCount}`;
      if (subId === 'treatments' && treatmentTodayCount > 0) return `${treatmentTodayCount}`;
    }
    if (parentId === 'feed_supply' && feedAlertsCount > 0 && subId === 'feeds') {
      return `${feedAlertsCount}`;
    }
    return null;
  };

  interface NavSection {
    title: string;
    items: NavGroupItem[];
  }

  // Grouped navigation hierarchy with section headers
  const navSections: NavSection[] = [
    {
      title: 'Farm Operations',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          icon: LayoutGrid,
        },
        {
          id: 'tasks',
          label: 'Tasks & Schedules',
          icon: CheckSquare,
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
      ],
    },
    {
      title: 'Herd Management',
      items: [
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
      ],
    },
    {
      title: 'Financials & Reports',
      items: [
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
      ],
    },
    {
      title: 'System & Settings',
      items: [
        {
          id: 'settings',
          label: 'Settings',
          icon: Settings,
        },
      ],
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

      {/* Dark Themed Navigation Pane covering up to the top */}
      <aside
        aria-label="Application Navigation"
        className={`no-print fixed top-0 bottom-0 left-0 z-40 w-64 h-screen max-w-[85vw] bg-[#04342C] text-[#E7F4EE] flex flex-col justify-between border-r border-[#085041] transition-transform duration-300 ease-in-out select-none shadow-xl ${
          mobileOpen
            ? 'translate-x-0 shadow-2xl'
            : isCollapsed
            ? '-translate-x-full'
            : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Farm Name and Logo on TOP of Navigation Pane */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-[#085041] bg-[#02241E] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#1D9E75]/40 shadow-xs shrink-0 bg-[#04342C]">
              <img
                src={user?.logo_url || '/app.png'}
                alt={farmName || 'Farm Logo'}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/app.png';
                }}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate leading-tight tracking-tight">
                {farmName || user?.farm_name || 'Smart Goat Farm'}
              </h2>
              <span
                className="text-[11px] text-[#5DCAA5] flex items-center gap-1 font-medium mt-0.5"
                title={daysActive ? `Farm active for ${formatActiveDuration(daysActive)}` : 'Active Herd'}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#5DCAA5] animate-pulse shrink-0" />
                <span className="truncate">
                  {daysActive ? `${formatActiveDuration(daysActive)} active` : 'Active Herd'}
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="hidden md:flex p-1.5 rounded-lg text-[#C3E6D6] hover:bg-[#085041] hover:text-white transition-colors cursor-pointer"
                title="Collapse Navigation ([ or ⌘B)"
                aria-label="Collapse Navigation"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="flex md:hidden p-1.5 rounded-lg text-[#C3E6D6] hover:bg-[#085041] hover:text-white transition-colors cursor-pointer"
              aria-label="Close Navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Items List with Category Groupings */}
        <div className="flex-1 overflow-y-auto py-2 space-y-3 scrollbar-thin scrollbar-thumb-[#085041]">
          {navSections.map(section => (
            <div key={section.title} className="space-y-0.5">
              <div className="px-4 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#5DCAA5]/70 select-none">
                {section.title}
              </div>
              {section.items.map(item => {
                const hasSub = item.subItems && item.subItems.length > 0;
                const isParentActive = activeTab === item.id;
                const isExpanded = expandedGroups[item.id] ?? false;
                const Icon = item.icon;
                const itemAlertCount = getItemAlertCount(item.id);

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
                      className={`group w-full flex items-center justify-between px-4 py-2.5 text-left transition-colors cursor-pointer text-sm ${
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

                      <div className="flex items-center gap-2 shrink-0">
                        {/* Notification Indicator on exact nav item (hidden when viewing this section) */}
                        {!isParentActive && itemAlertCount > 0 && (
                          <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-[11px] font-bold rounded-full bg-rose-500 text-white leading-none shadow-xs animate-pulse">
                            {itemAlertCount > 99 ? '99+' : itemAlertCount}
                          </span>
                        )}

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
                      </div>
                    </button>

                    {/* Sub-Items Tray */}
                    {hasSub && isExpanded && (
                      <div className="bg-[#02241E] py-1 border-y border-[#085041]/60">
                        {item.subItems!.map(sub => {
                          const isSubActive =
                            isParentActive &&
                            (activeSubTab === sub.id ||
                              (activeSubTab === 'analytics' && sub.id === 'analytical') ||
                              (activeSubTab === 'analytical' && sub.id === 'analytics'));
                          const subAlertText = getSubItemAlertText(item.id, sub.id);

                          return (
                            <button
                              key={sub.id}
                              type="button"
                              id={`nav-sub-${item.id}-${sub.id}`}
                              onClick={() => {
                                setActiveTab(item.id, sub.id);
                                setMobileOpen(false);
                              }}
                              className={`group w-full flex items-center justify-between pl-[46px] pr-4 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                                isSubActive
                                  ? 'bg-[#0F6E56] text-white font-medium border-l-4 border-l-[#5DCAA5] shadow-xs'
                                  : 'text-white hover:bg-[#085041] hover:text-white font-normal'
                              }`}
                            >
                              <div className="flex items-center min-w-0">
                                <span className="truncate text-white">{sub.label}</span>
                              </div>

                              {/* Sub-item specific notification indicator (hidden when currently on this sub-page) */}
                              {!isSubActive && subAlertText && (
                                <span className="ml-2 inline-flex items-center justify-center min-w-5 h-4 px-1.5 text-[10px] font-bold rounded-full bg-rose-500 text-white leading-none shrink-0 shadow-xs">
                                  {subAlertText}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Bottom Section: Reset Data (Demo only), Farm Copyright & Developer Contact */}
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

          <div className="px-1 pt-2 border-t border-[#085041]/70 text-[11px] text-[#E7F4EE]">
            <div className="text-stone-300 font-medium">
              Developed by: <span className="text-white font-semibold">Blasio Odhiambo</span>
            </div>
            <a
              href="tel:0703165843"
              className="inline-flex items-center gap-1.5 mt-1 text-[#5DCAA5] hover:text-white transition-colors group cursor-pointer"
              title="Call Blasio Odhiambo: 0703165843"
            >
              <Phone className="w-3 h-3 text-[#5DCAA5] group-hover:text-white transition-colors shrink-0" />
              <span className="font-mono text-[11px]">tel: 0703165843</span>
            </a>
          </div>
        </div>
      </aside>
    </>
  );
};
