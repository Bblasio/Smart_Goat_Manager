import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { formatActiveDuration, resolveEstablishmentDateString } from '../utils/dateHelper';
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
  Truck,
  Building2,
  Settings,
  Users,
  Activity,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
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
  const { farmName, user, daysActive, isDemoMode, goats = [], kidGrowthRecords = [], sales = [], mortalities = [], activeRole } = useFarm();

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
    supplies: false,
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
    // Staff Role: Simplified interface focused on daily tasks, animal records, feeding, health, breeding, and logs
    if (activeRole === 'Staff') {
      return [
        {
          title: 'Daily Operations',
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
              label: 'Inventory Management',
              icon: Package,
              subItems: [
                { id: 'overview', label: 'Stock Overview' },
                { id: 'feeds', label: 'Feeds & Supplements' },
                { id: 'machinery', label: 'Machinery & Equipment' },
                { id: 'farm_inputs', label: 'Farm Inputs' },
                { id: 'fodder', label: 'Fodder Management' },
                { id: 'meds', label: 'Medication Inventory' },
              ],
            },
            {
              id: 'suppliers',
              label: 'Suppliers',
              icon: Building2,
            },
          ],
        },
        {
          title: 'Livestock Care',
          items: [
            {
              id: 'records',
              label: 'Herd Records',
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
                { id: 'health_records', label: 'Health records' },
                { id: 'vaccinations', label: 'Vaccinations' },
                { id: 'quarantine', label: 'Quarantine' },
                { id: 'mortality', label: 'Mortality Logs' },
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
          title: 'Operational Logs & Reports',
          items: [
            {
              id: 'reports',
              label: 'Finances & Reports',
              icon: TrendingUp,
              subItems: [
                { id: 'sales', label: 'Sales Records' },
                { id: 'expenses', label: 'Expense Records' },
                { id: 'analytical', label: 'Staff Reports & Mortality' },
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
            label: 'Inventory Management',
            icon: Package,
            subItems: [
              { id: 'overview', label: 'Stock Overview' },
              { id: 'feeds', label: 'Feeds & Supplements' },
              { id: 'machinery', label: 'Machinery & Equipment' },
              { id: 'farm_inputs', label: 'Farm Inputs' },
              { id: 'fodder', label: 'Fodder Management' },
              { id: 'meds', label: 'Medication Inventory' },
            ],
          },
          {
            id: 'suppliers',
            label: 'Suppliers',
            icon: Building2,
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
              { id: 'kids', label: 'Kids Nursery' },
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
              { id: 'health_records', label: 'Health records' },
              { id: 'vaccinations', label: 'Vaccinations' },
              { id: 'quarantine', label: 'Quarantine' },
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
              ...(activeRole === 'Owner' ? [{ id: 'farm_advisor', label: 'Farm Advisor' }] : []),
            ],
          },
        ],
      },
      ...(activeRole === 'Owner'
        ? [
            {
              title: 'Admin Logs & Oversight',
              items: [
                {
                  id: 'users' as AppView,
                  label: 'User Management',
                  icon: Users,
                },
                {
                  id: 'activity_logs' as AppView,
                  label: 'Activity Logs',
                  icon: Activity,
                },
              ],
            },
          ]
        : []),
      {
        title: 'System & Settings',
        items: [
          {
            id: 'settings' as AppView,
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
        className={`no-print fixed top-0 bottom-0 left-0 z-40 w-60 h-screen max-w-[85vw] bg-gradient-to-b from-[#032D24] via-[#04382D] to-[#02231C] text-[#ECFDF5] flex flex-col justify-between border-r border-white/10 transition-transform duration-300 ease-in-out select-none shadow-xl ${
          mobileOpen
            ? 'translate-x-0 shadow-2xl'
            : isCollapsed
            ? '-translate-x-full'
            : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Farm Name and Logo on TOP of Navigation Pane */}
        <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/10 bg-[#02231B] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg overflow-hidden border border-white/15 shadow-xs shrink-0 bg-[#04342C]">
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
                className="text-[10px] text-white flex items-center gap-1 font-semibold mt-0.5"
                title={daysActive ? `Farm active for ${formatActiveDuration(daysActive, resolveEstablishmentDateString(user) || user?.created_at)}` : 'Active Herd'}
              >
                <span className="truncate">
                  {daysActive ? `${formatActiveDuration(daysActive, resolveEstablishmentDateString(user) || user?.created_at)} active` : 'Active Herd'}
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="hidden md:flex p-1.5 rounded-lg text-white/85 hover:bg-[#095C47] hover:text-white transition-colors cursor-pointer"
                title="Collapse Navigation ([ or ⌘B)"
                aria-label="Collapse Navigation"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="flex md:hidden p-1.5 rounded-lg text-white/85 hover:bg-[#095C47] hover:text-white transition-colors cursor-pointer"
              aria-label="Close Navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Items List with Category Groupings */}
        <div className="flex-1 overflow-y-auto py-2 space-y-3 scrollbar-thin scrollbar-thumb-[#0D6951]">
          {navSections.map(section => (
            <div key={section.title} className="space-y-0.5">
              <div className="px-4 pt-1.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-white/75 select-none">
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
                      className={`group w-full flex items-center justify-between px-3.5 py-2.5 text-left transition-all cursor-pointer text-[15px] ${
                        isParentActive
                          ? 'bg-gradient-to-r from-[#10B981] to-[#059669] text-white font-semibold border-l-4 border-l-white/25 shadow-md shadow-emerald-950/30'
                          : 'text-white/95 hover:text-white hover:bg-[#095945] active:bg-[#064536] font-medium'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-1.5">
                        <Icon
                          className={`w-4.5 h-4.5 shrink-0 transition-colors ${
                            isParentActive ? 'text-white' : 'text-white/90 group-hover:text-white'
                          }`}
                          strokeWidth={isParentActive ? 2.1 : 1.85}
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
                                : 'text-white/85 group-hover:text-white hover:bg-black/20'
                            }`}
                            title={isExpanded ? 'Collapse' : 'Expand'}
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5" strokeWidth={2.2} />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" strokeWidth={2.2} />
                            )}
                          </span>
                        )}
                      </div>
                    </button>

                    {/* Sub-Items Tray */}
                    {hasSub && isExpanded && (
                      <div className="bg-[#02241C] py-0.5 border-y border-white/10">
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
                                className={`group w-full flex items-center justify-between pl-8 pr-3 py-2 text-left text-[14px] sm:text-[15px] transition-all cursor-pointer ${
                                  isSubActive
                                    ? 'bg-[#10B981]/95 text-white font-semibold border-l-4 border-l-white/25 shadow-xs'
                                    : 'text-white/90 hover:bg-[#095945] hover:text-white font-medium'
                                }`}
                              >
                                <div className="flex items-center justify-between w-full min-w-0 gap-1.5">
                                  <span className="truncate text-current">{sub.label}</span>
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
          {/* Bottom Section: Farm Copyright & Developer Contact */}
          <div className="border-t border-white/10 bg-[#02231B] p-3 shrink-0 space-y-2">
            <div className="px-1 text-[11px] text-white/80 font-mono truncate">
              &copy; 2026 &ndash; {farmName || 'Smart Goat Manager'}
            </div>

            <div className="px-1 pt-2 border-t border-white/10 text-[11px] text-white space-y-1">
              <div className="text-white/80 font-medium">
                Developed by: <span className="text-white font-semibold">Blasio Odhiambo</span>
              </div>
            </div>
          </div>
      </aside>
    </>
  );
};
