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
  ShieldCheck,
  Briefcase,
  UserCheck,
  LucideIcon
} from 'lucide-react';
import { AppView, UserRole } from '../types';

interface SidebarProps {
  activeTab: AppView;
  setActiveTab: (tab: AppView, subTab?: string) => void;
  onOpenAddModal?: () => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  onOpenNotificationModal?: () => void;
  todayNotificationCount?: number;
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
}) => {
  const { farmName, user, daysActive, isDemoMode, resetToSampleData, goats = [], kidGrowthRecords = [], sales = [], mortalities = [], activeRole, setActiveRole } = useFarm();

  // Accurate Herd Numbers: Total remaining on farm (excluding dead and sold, including kids)
  const herdStats = React.useMemo(() => {
    const deadTags = new Set<string>();
    const soldTags = new Set<string>();

    (mortalities || []).forEach(m => {
      if (m.goat_id) deadTags.add(m.goat_id.toUpperCase());
    });
    (sales || []).forEach(s => {
      if (s.goat_id) soldTags.add(s.goat_id.toUpperCase());
    });

    const remainingGoats = (goats || []).filter(g => {
      const tagUpper = (g.tag_number || '').toUpperCase();
      const idUpper = (g.id || '').toUpperCase();
      if (g.status === 'Dead' || (g as any).status === 'Deceased') return false;
      if (g.status === 'Sold') return false;
      if (deadTags.has(tagUpper) || deadTags.has(idUpper)) return false;
      if (soldTags.has(tagUpper) || soldTags.has(idUpper)) return false;
      return true;
    });

    const remainingKidsRecords = (kidGrowthRecords || []).filter(k => {
      const tagUpper = (k.kid_tag || '').toUpperCase();
      if (k.status === 'Sold' || (k as any).status === 'Dead') return false;
      if (soldTags.has(tagUpper) || deadTags.has(tagUpper)) return false;
      return !remainingGoats.some(g => (g.tag_number || '').toUpperCase() === tagUpper);
    });

    const bucksCount = remainingGoats.filter(g => g.gender === 'Male').length;
    const doesCount = remainingGoats.filter(g => g.gender === 'Female').length;
    const kidsCount = remainingKidsRecords.length;
    const activeCount = remainingGoats.filter(g => g.status === 'Active' || g.status === 'Pregnant').length;
    const totalRemaining = remainingGoats.length + remainingKidsRecords.length;

    return {
      total: totalRemaining,
      active: activeCount,
      kids: kidsCount,
      bucks: bucksCount,
      does: doesCount,
      goatsCount: remainingGoats.length,
    };
  }, [goats, kidGrowthRecords, sales, mortalities]);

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

  interface NavSection {
    title: string;
    items: NavGroupItem[];
  }

  // Grouped navigation hierarchy with section headers tailored by RBAC Role
  const navSections: NavSection[] = React.useMemo(() => {
    // Staff Role: Simplified interface focused on daily tasks, animal records, feeding, health, breeding, and small sales/expenses
    if (activeRole === 'Staff') {
      return [
        {
          title: 'Daily Operations',
          items: [
            {
              id: 'tasks',
              label: 'Daily Tasks',
              icon: CheckSquare,
            },
            {
              id: 'feed_supply',
              label: 'Feeding & Supplies',
              icon: Package,
              subItems: [
                { id: 'feeds', label: 'Feed Stockpile' },
                { id: 'fodder', label: 'Fodder' },
                { id: 'meds', label: 'Medications' },
              ],
            },
          ],
        },
        {
          title: 'Livestock Care',
          items: [
            {
              id: 'records',
              label: 'Animal Records',
              icon: ClipboardList,
              subItems: [
                { id: 'goats', label: 'Goats Registry' },
                { id: 'kids', label: 'Kids Nursery' },
              ],
            },
            {
              id: 'health_vet',
              label: 'Health & Vet',
              icon: Stethoscope,
              subItems: [
                { id: 'checkups', label: 'Checkups' },
                { id: 'vaccinations', label: 'Vaccinations' },
                { id: 'treatments', label: 'Treatments' },
              ],
            },
            {
              id: 'breeding_estimator',
              label: 'Breeding',
              icon: Calendar,
              subItems: [
                { id: 'pre_breeding', label: 'Pre-Breeding' },
                { id: 'mating_breeding', label: 'Mating' },
                { id: 'pregnancy_kidding', label: 'Pregnancy & Kidding' },
              ],
            },
          ],
        },
        {
          title: 'Operational Logs',
          items: [
            {
              id: 'reports',
              label: 'Sales & Expenses',
              icon: TrendingUp,
              subItems: [
                { id: 'sales', label: 'Record Sale' },
                { id: 'expenses', label: 'Record Expense' },
              ],
            },
          ],
        },
      ];
    }

    // Owner (Admin) & Manager Roles:
    return [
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
            label: 'Daily Tasks',
            icon: CheckSquare,
          },
          {
            id: 'feed_supply',
            label: 'Feed & Supply',
            icon: Package,
            subItems: [
              { id: 'feeds', label: 'Feed Stockpile' },
              { id: 'fodder', label: 'Fodder' },
              { id: 'meds', label: 'Medications' },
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
              ...(activeRole === 'Owner' ? [{ id: 'workers', label: 'Herd Staff' }] : []),
            ],
          },
          {
            id: 'breeding_estimator',
            label: 'Breeding',
            icon: Calendar,
            subItems: [
              { id: 'pre_breeding', label: 'Pre-Breeding' },
              { id: 'mating_breeding', label: 'Mating' },
              { id: 'pregnancy_kidding', label: 'Pregnancy & Kidding' },
            ],
          },
          {
            id: 'health_vet',
            label: 'Health & Vet',
            icon: Stethoscope,
            subItems: [
              { id: 'checkups', label: 'Checkups' },
              { id: 'vaccinations', label: 'Vaccinations' },
              { id: 'treatments', label: 'Treatments' },
              { id: 'mortality', label: 'Mortality' },
            ],
          },
        ],
      },
      {
        title: 'Finances & Reports',
        items: [
          {
            id: 'reports',
            label: 'Finances & Reports',
            icon: TrendingUp,
            subItems: [
              { id: 'sales', label: 'Sales' },
              { id: 'expenses', label: 'Expenses' },
              { id: 'analytical', label: 'Reports' },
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
  }, [activeRole]);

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
        className={`no-print fixed top-0 bottom-0 left-0 z-40 w-60 h-screen max-w-[85vw] bg-[#04342C] text-[#E7F4EE] flex flex-col justify-between border-r border-[#085041] transition-transform duration-300 ease-in-out select-none shadow-xl ${
          mobileOpen
            ? 'translate-x-0 shadow-2xl'
            : isCollapsed
            ? '-translate-x-full'
            : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Farm Name and Logo on TOP of Navigation Pane */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[#085041] bg-[#02241E] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-[#1D9E75]/40 shadow-xs shrink-0 bg-[#04342C]">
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
              <h2 className="text-xs font-bold text-white truncate leading-tight tracking-tight">
                {farmName || user?.farm_name || 'Smart Goat Farm'}
              </h2>
              <span
                className="text-[10px] text-[#5DCAA5] flex items-center gap-1 font-medium mt-0.5"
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

        {/* RBAC Active Role Indicator & Direct Role Switcher */}
        <div className="px-3 py-2 bg-[#02241E]/90 border-b border-[#085041] flex flex-col gap-1.5 shrink-0 select-none">
          <div className="flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-wider font-bold text-[#5DCAA5]/80">Active Role</span>
            <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
              activeRole === 'Owner'
                ? 'bg-purple-900/60 text-purple-200 border-purple-700/60'
                : activeRole === 'Manager'
                ? 'bg-blue-900/60 text-blue-200 border-blue-700/60'
                : 'bg-emerald-900/60 text-emerald-200 border-emerald-700/60'
            }`}>
              {activeRole === 'Owner' && <ShieldCheck className="w-3 h-3 text-purple-300" />}
              {activeRole === 'Manager' && <Briefcase className="w-3 h-3 text-blue-300" />}
              {activeRole === 'Staff' && <UserCheck className="w-3 h-3 text-emerald-300" />}
              <span>{activeRole}</span>
            </span>
          </div>
          {/* Quick direct switch buttons */}
          <div className="grid grid-cols-3 gap-1 pt-0.5">
            <button
              type="button"
              onClick={() => setActiveRole('Owner')}
              title="Full system access & staff administration"
              className={`py-1 px-1 rounded-lg text-[10px] font-semibold transition-all text-center cursor-pointer ${
                activeRole === 'Owner'
                  ? 'bg-purple-600 text-white font-bold shadow-xs'
                  : 'bg-[#085041] text-[#C3E6D6] hover:bg-[#0F6E56] hover:text-white'
              }`}
            >
              Owner
            </button>
            <button
              type="button"
              onClick={() => setActiveRole('Manager')}
              title="Farm operations & supervision"
              className={`py-1 px-1 rounded-lg text-[10px] font-semibold transition-all text-center cursor-pointer ${
                activeRole === 'Manager'
                  ? 'bg-blue-600 text-white font-bold shadow-xs'
                  : 'bg-[#085041] text-[#C3E6D6] hover:bg-[#0F6E56] hover:text-white'
              }`}
            >
              Manager
            </button>
            <button
              type="button"
              onClick={() => setActiveRole('Staff')}
              title="Simplified interface: daily tasks, records, feeding, health, breeding, small sales/expenses"
              className={`py-1 px-1 rounded-lg text-[10px] font-semibold transition-all text-center cursor-pointer ${
                activeRole === 'Staff'
                  ? 'bg-emerald-600 text-white font-bold shadow-xs'
                  : 'bg-[#085041] text-[#C3E6D6] hover:bg-[#0F6E56] hover:text-white'
              }`}
            >
              Staff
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
                      className={`group w-full flex items-center justify-between px-3.5 py-2.5 text-left transition-colors cursor-pointer text-[15px] ${
                        isParentActive
                          ? 'bg-[#0F6E56] text-white font-semibold shadow-xs'
                          : 'text-[#E7F4EE]/90 hover:text-white hover:bg-[#085041] active:bg-[#02241E] font-medium'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-1.5">
                        <Icon
                          className={`w-4.5 h-4.5 shrink-0 transition-colors ${
                            isParentActive ? 'text-white' : 'text-[#5DCAA5] group-hover:text-white'
                          }`}
                          strokeWidth={1.75}
                        />
                        <div className="min-w-0 flex-1">
                          <span className="truncate block">{item.label}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                        {hasSub && (
                          <span
                            onClick={(e) => toggleGroup(item.id, e)}
                            className={`p-1 rounded transition-colors ${
                              isParentActive
                                ? 'text-white hover:bg-black/15'
                                : 'text-[#5DCAA5]/70 group-hover:text-white hover:bg-[#04342C]'
                            }`}
                            title={isExpanded ? 'Collapse' : 'Expand'}
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" strokeWidth={2} />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" strokeWidth={2} />
                            )}
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Sub-Items Tray */}
                    {hasSub && isExpanded && (
                      <div className="bg-[#02241E] py-0.5 border-y border-[#085041]/60">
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
                              className={`group w-full flex items-center justify-between pl-8 pr-3 py-2 text-left text-[14px] sm:text-[15px] transition-colors cursor-pointer ${
                                isSubActive
                                  ? 'bg-[#0F6E56] text-white font-semibold border-l-4 border-l-[#5DCAA5] shadow-xs'
                                  : 'text-white hover:bg-[#085041] hover:text-white font-medium'
                              }`}
                            >
                              <div className="flex items-center justify-between w-full min-w-0 gap-1.5">
                                <span className="truncate text-white">{sub.label}</span>
                              </div>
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

          <div className="px-1 pt-2 border-t border-[#085041]/70 text-[11px] text-[#E7F4EE] space-y-1">
            <div className="text-stone-300 font-medium">
              Developed by: <span className="text-white font-semibold">Blasio Odhiambo</span>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
