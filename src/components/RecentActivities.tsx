import React, { useState, useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { useConfirmDialog } from '../context/ConfirmDialogContext';
import {
  Clock,
  Stethoscope,
  Activity,
  PawPrint,
  Calendar,
  Droplet,
  DollarSign,
  Receipt,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Trash2,
} from 'lucide-react';

interface RecentActivitiesProps {
  onNavigateToRecords?: () => void;
  onNavigateToHealth?: () => void;
  onNavigateToBreeding?: () => void;
}

interface ActivityItem {
  id: string;
  type: 'goat' | 'health' | 'birth' | 'breeding' | 'milk' | 'sale' | 'expense';
  title: string;
  detail: string;
  badge: string;
  dateStr: string;
  timestamp: number;
}

export const RecentActivities: React.FC<RecentActivitiesProps> = ({
  onNavigateToRecords,
  onNavigateToHealth,
  onNavigateToBreeding,
}) => {
  const {
    goats,
    health,
    breeding,
    milk,
    sales,
    expenses,
    activities: farmActivities,
    deleteActivity,
    activeRole,
    activeStaffUser,
    user
  } = useFarm();

  // Only Admin dashboard has delete capability; Managers and Staff must not delete activities
  const isAdmin =
    (activeRole === 'Owner' || (activeRole as string) === 'Admin') &&
    (!activeStaffUser || activeStaffUser.role === 'Owner' || (activeStaffUser.role as any) === 'Admin');

  const { confirmDelete } = useConfirmDialog();

  const SYSTEM_MAX_ACTIVITIES = 20;
  const [visibleCount, setVisibleCount] = useState<number>(5);

  const allActivities: ActivityItem[] = useMemo(() => {
    const list: ActivityItem[] = [];

    // 1. Real activities tailored to specific users
    if (farmActivities && farmActivities.length > 0) {
      farmActivities.forEach(act => {
        let type: ActivityItem['type'] = 'goat';
        if (act.category === 'Health' || act.category === 'Mortality') type = 'health';
        else if (act.category === 'Breeding') type = 'breeding';
        else if (act.category === 'Feed') type = 'expense';
        else if (act.category === 'Quarantine') type = 'health';

        const userAttribution = act.user_name || 'Team Member';

        list.push({
          id: `act-${act.id}`,
          type,
          title: act.action,
          detail: `By: ${userAttribution}${act.details ? ` — ${act.details}` : ''}`,
          badge: act.category || 'Activity',
          dateStr: act.timestamp ? new Date(act.timestamp).toLocaleDateString() : 'Recently',
          timestamp: act.timestamp ? new Date(act.timestamp).getTime() : Date.now(),
        });
      });
    }

    // 2. Goats registered (if additional records needed)
    goats.forEach(g => {
      let ts = Date.now();
      if (g.created_at) {
        ts = new Date(g.created_at).getTime();
      } else if (g.dob) {
        ts = new Date(g.dob).getTime();
      }
      list.push({
        id: `goat-${g.id}`,
        type: 'goat',
        title: `Goat: ${g.tag_number || g.name || g.id}`,
        detail: `${g.breed || 'Caprine'} • ${g.gender || 'Unknown'} • ${g.weight_kg ? `${g.weight_kg} kg` : 'Active'}`,
        badge: 'Herd Registry',
        dateStr: g.created_at ? new Date(g.created_at).toLocaleDateString() : (g.dob || 'Recently'),
        timestamp: ts,
      });
    });

    // 2. Health & Vaccination logs
    health.forEach(h => {
      const ts = h.checkup_date ? new Date(h.checkup_date).getTime() : Date.now();
      list.push({
        id: `health-${h.id}`,
        type: 'health',
        title: `Health: ${h.treatment || h.condition || 'Routine Checkup'}`,
        detail: `Goat ${h.goat_id || 'Herd'} • ${h.condition || 'General health'} • ${h.status || 'Logged'}`,
        badge: 'Health & Vet',
        dateStr: h.checkup_date || 'Recently',
        timestamp: ts,
      });
    });

    // 3. Breeding & Births
    breeding.forEach(b => {
      const isBirth = b.actual_birth_date || (b.status && b.status.toLowerCase() === 'delivered') || (b.kids_born && b.kids_born > 0);
      if (isBirth) {
        const ts = b.actual_birth_date ? new Date(b.actual_birth_date).getTime() : Date.now();
        list.push({
          id: `birth-${b.id}`,
          type: 'birth',
          title: `New Birth: ${b.kids_born ? `${b.kids_born} Kids Born` : 'Kidding Completed'}`,
          detail: `Dam: ${b.female_id || 'Doe'} • Sire: ${b.male_id || 'Buck'}`,
          badge: 'New Birth',
          dateStr: b.actual_birth_date || b.expected_birth || 'Recently',
          timestamp: ts,
        });
      } else {
        const ts = b.mating_date ? new Date(b.mating_date).getTime() : Date.now();
        list.push({
          id: `breeding-${b.id}`,
          type: 'breeding',
          title: `Breeding: ${b.female_id || 'Doe'}`,
          detail: `Mated with ${b.male_id || 'Buck'} • Due: ${b.expected_birth || 'Scheduled'}`,
          badge: 'Breeding',
          dateStr: b.mating_date || 'Recently',
          timestamp: ts,
        });
      }
    });

    // 4. Milk records
    milk.forEach(m => {
      const ts = m.date ? new Date(m.date).getTime() : Date.now();
      const total = m.total_liters ?? ((m.morning_liters || 0) + (m.evening_liters || 0));
      list.push({
        id: `milk-${m.id}`,
        type: 'milk',
        title: `Milk Harvest: ${total.toFixed(1)} Liters`,
        detail: `Goat ${m.goat_id || 'Doe'} • Morning: ${m.morning_liters || 0}L • Evening: ${m.evening_liters || 0}L`,
        badge: 'Dairy Yield',
        dateStr: m.date || 'Recently',
        timestamp: ts,
      });
    });

    // 5. Sales records
    sales.forEach(s => {
      const ts = s.sale_date ? new Date(s.sale_date).getTime() : Date.now();
      list.push({
        id: `sale-${s.id}`,
        type: 'sale',
        title: `Livestock Sale: ${s.goat_id || 'Goat'}`,
        detail: `Amount: Ksh ${s.price?.toLocaleString() || '0'} • Buyer: ${s.buyer_name || 'Market'}`,
        badge: 'Farm Sale',
        dateStr: s.sale_date || 'Recently',
        timestamp: ts,
      });
    });

    // 6. Expense records
    expenses.forEach(e => {
      const ts = e.date ? new Date(e.date).getTime() : Date.now();
      list.push({
        id: `expense-${e.id}`,
        type: 'expense',
        title: `Expense: ${e.category || 'Farm Supply'}`,
        detail: `${e.title || 'Farm maintenance'} • Cost: Ksh ${e.amount?.toLocaleString() || '0'}`,
        badge: 'Expense',
        dateStr: e.date || 'Recently',
        timestamp: ts,
      });
    });

    // Sort descending by timestamp and cap at SYSTEM_MAX_ACTIVITIES (20)
    list.sort((a, b) => b.timestamp - a.timestamp);
    return list.slice(0, SYSTEM_MAX_ACTIVITIES);
  }, [farmActivities, goats, health, breeding, milk, sales, expenses]);

  const activities = useMemo(() => {
    return allActivities.slice(0, visibleCount);
  }, [allActivities, visibleCount]);

  const getIcon = (type: ActivityItem['type']) => {
    switch (type) {
      case 'goat':
        return <PawPrint className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5]" />;
      case 'health':
        return <Stethoscope className="w-4 h-4 text-[#A32D2D] dark:text-[#F09595]" />;
      case 'birth':
        return <Activity className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5]" />;
      case 'breeding':
        return <Calendar className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5]" />;
      case 'milk':
        return <Droplet className="w-4 h-4 text-[#0F6E56] dark:text-[#5DCAA5]" />;
      case 'sale':
        return <DollarSign className="w-4 h-4 text-[#854F0B] dark:text-[#EF9F27]" />;
      case 'expense':
        return <Receipt className="w-4 h-4 text-[#5F5E5A] dark:text-[#B4B2A9]" />;
      default:
        return <CheckCircle2 className="w-4 h-4 text-stone-600 dark:text-stone-400" />;
    }
  };

  const getBadgeClass = (type: ActivityItem['type']) => {
    switch (type) {
      case 'goat':
        return 'bg-emerald-600 text-white shadow-2xs';
      case 'health':
        return 'bg-rose-600 text-white shadow-2xs';
      case 'birth':
        return 'bg-teal-600 text-white shadow-2xs';
      case 'breeding':
        return 'bg-emerald-700 text-white shadow-2xs';
      case 'milk':
        return 'bg-teal-700 text-white shadow-2xs';
      case 'sale':
        return 'bg-amber-500 text-white shadow-2xs';
      case 'expense':
        return 'bg-stone-600 text-white shadow-2xs';
      default:
        return 'bg-stone-600 text-white shadow-2xs';
    }
  };

  return (
    <div className="bg-white dark:bg-[#131F1A] p-6 rounded-2xl border border-emerald-200/85 dark:border-emerald-800/60 shadow-xs transition-colors">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50 flex items-center justify-center">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-base font-bold text-stone-900 dark:text-white flex items-center gap-2">
              <span>Recent Activities</span>
            </h4>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Audit log of newly logged livestock, health updates, and farm events
            </p>
          </div>
        </div>

        {onNavigateToRecords && (
          <button
            type="button"
            onClick={onNavigateToRecords}
            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-semibold flex items-center gap-1"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {activities.length === 0 ? (
        <div className="py-8 text-center text-xs text-stone-400 dark:text-stone-500">
          No farm activities logged yet. Register a goat or log a health check to see recent updates here.
        </div>
      ) : (
        <div className="divide-y divide-stone-100 dark:divide-stone-800">
          {activities.map(item => (
            <div
              key={item.id}
              className="py-3 flex items-start justify-between gap-3 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/35 rounded-xl px-2 transition-colors"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 p-2 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/50 border border-emerald-200/60 dark:border-emerald-800/40 shrink-0">
                  {getIcon(item.type)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-stone-900 dark:text-stone-100 text-xs sm:text-sm truncate">
                      {item.title}
                    </span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${getBadgeClass(
                        item.type
                      )}`}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5 truncate">
                    {item.detail}
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0 flex items-center gap-2">
                <span className="text-[11px] font-mono text-stone-400 dark:text-stone-500 block">
                  {item.dateStr}
                </span>
                {isAdmin && item.id.startsWith('act-') && (
                  <button
                    type="button"
                    onClick={() => {
                      confirmDelete({
                        title: 'Delete Record?',
                        itemName: 'Activity Log Entry',
                        message: 'Are you sure you want to delete this record? This action cannot be undone.',
                        confirmText: 'Delete',
                        cancelText: 'Cancel',
                        onConfirm: () => deleteActivity(item.id.replace('act-', '')),
                      });
                    }}
                    title="Delete activity record from feed (Admin)"
                    className="p-1 rounded-md text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {allActivities.length > 5 && (
        <div className="pt-3 mt-1 border-t border-stone-100 dark:border-stone-800 flex justify-center">
          {visibleCount < allActivities.length ? (
            <button
              type="button"
              onClick={() => setVisibleCount(prev => Math.min(prev + 5, allActivities.length))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer shadow-2xs"
            >
              <span>Show More</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setVisibleCount(5)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-700 dark:text-stone-300 transition-colors cursor-pointer shadow-2xs"
            >
              <span>Show Less</span>
              <ChevronDown className="w-3.5 h-3.5 rotate-180 transition-transform" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
