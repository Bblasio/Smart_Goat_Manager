import React from 'react';
import {
  TrendingUp,
  DollarSign,
  ArrowUpRight,
  Tag,
  CheckCircle2,
  Calendar,
  User,
  ShoppingBag,
  ChevronRight,
  Plus
} from 'lucide-react';
import { SaleRecord, GoatRecord } from '../types';
import { useUnits } from '../context/UnitsContext';

interface RecentSalesFeedProps {
  sales: SaleRecord[];
  goats: GoatRecord[];
  onNavigateToRecords?: () => void;
  onOpenAddSale?: () => void;
  className?: string;
}

export const RecentSalesFeed: React.FC<RecentSalesFeedProps> = ({
  sales,
  goats,
  onNavigateToRecords,
  onOpenAddSale,
  className = '',
}) => {
  const { formatCurrency } = useUnits();

  // Sort sales newest to oldest and take last 5
  const recentTransactions = [...sales]
    .sort((a, b) => {
      const dateA = a.sale_date ? new Date(a.sale_date).getTime() : 0;
      const dateB = b.sale_date ? new Date(b.sale_date).getTime() : 0;
      return dateB - dateA;
    })
    .slice(0, 5);

  // Financial Insights calculations (Buying Price vs Selling Price -> Net Profit)
  const resolveBuyingPrice = (s: SaleRecord) => {
    const target = (s.goat_id || '').trim().toUpperCase();
    const matched = goats.find(
      g =>
        g.tag_number.toUpperCase() === target ||
        g.id === s.goat_id ||
        (g.name && g.name.trim().toUpperCase() === target)
    );
    return Number(s.purchase_price ?? matched?.purchase_price ?? 0);
  };

  const recentRevenue = recentTransactions.reduce((sum, s) => sum + (Number(s.price) || 0), 0);
  const recentBuyingCost = recentTransactions.reduce((sum, s) => sum + resolveBuyingPrice(s), 0);
  const recentNetProfit = recentTransactions.reduce((sum, s) => {
    const bPrice = resolveBuyingPrice(s);
    const sPrice = Number(s.price) || 0;
    return sum + (s.profit_loss != null ? Number(s.profit_loss) : sPrice - bPrice);
  }, 0);
  const avgSalePrice =
    recentTransactions.length > 0
      ? Math.round(recentRevenue / recentTransactions.length)
      : 0;
  
  // Total sold goats count
  const totalSoldGoats = goats.filter(g => {
    if (g.status === 'Sold') return true;
    const cleanTag = g.tag_number.toUpperCase();
    const cleanName = g.name ? g.name.trim().toUpperCase() : '';
    return sales.some(s => {
      const target = (s.goat_id || '').trim().toUpperCase();
      return target === cleanTag || s.goat_id === g.id || (cleanName && target === cleanName);
    });
  }).length;

  return (
    <div
      id="recent-sales-activity-feed"
      className={`bg-white dark:bg-[#131F1A] border border-white dark:border-stone-800 rounded-3xl p-6 shadow-xs transition-colors ${className}`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-white dark:border-stone-800">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 text-black dark:text-white flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-black dark:text-white">
                Commercial Velocity
              </span>
              <span className="inline-flex items-center px-2 py-0.2 rounded-full text-[10px] font-semibold bg-emerald-600 text-white">
                Last 5 Transactions
              </span>
            </div>
            <h3 className="text-lg font-bold text-black dark:text-white flex items-center gap-1.5 mt-0.5">
              <span>Recent Sales Activity</span>
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onOpenAddSale && (
            <button
              type="button"
              id="btn-quick-record-sale"
              onClick={onOpenAddSale}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record Sale</span>
            </button>
          )}
          {onNavigateToRecords && (
            <button
              type="button"
              id="btn-view-all-sales"
              onClick={onNavigateToRecords}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-50 dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700 text-black dark:text-white border border-stone-200 dark:border-stone-700 text-xs font-semibold transition-colors"
            >
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Financial Insights Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 border-b border-white dark:border-stone-800">
        <div className="p-3 rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/40 border border-white dark:border-stone-800">
          <div className="text-[11px] font-bold text-black dark:text-white">
            Selling Total
          </div>
          <div className="text-lg font-black text-black dark:text-white font-mono mt-0.5">
            {formatCurrency(recentRevenue)}
          </div>
          <div className="text-[10px] text-stone-600 dark:text-stone-400">
            Buying cost: {formatCurrency(recentBuyingCost)}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-emerald-50/35 dark:bg-emerald-950/20 border border-white dark:border-stone-800">
          <div className="text-[11px] font-bold text-black dark:text-white">
            Net Profit
          </div>
          <div className={`text-lg font-black font-mono mt-0.5 ${recentNetProfit >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>
            {recentNetProfit >= 0 ? '+' : '-'}{formatCurrency(Math.abs(recentNetProfit))}
          </div>
          <div className="text-[10px] text-stone-500 dark:text-stone-400">
            Selling minus buying price
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-emerald-50/35 dark:bg-emerald-950/20 border border-white dark:border-stone-800">
          <div className="text-[11px] font-bold text-black dark:text-white">
            Avg Selling Price
          </div>
          <div className="text-lg font-black text-black dark:text-white font-mono mt-0.5">
            {formatCurrency(avgSalePrice)}
          </div>
          <div className="text-[10px] text-stone-500 dark:text-stone-400">
            Commercial benchmark
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-emerald-50/35 dark:bg-emerald-950/20 border border-white dark:border-stone-800">
          <div className="text-[11px] font-bold text-black dark:text-white">
            Total Sold Goats
          </div>
          <div className="text-lg font-black text-black dark:text-white font-mono mt-0.5">
            {totalSoldGoats} Head
          </div>
          <div className="text-[10px] text-stone-500 dark:text-stone-400">
            Marked 'Sold' in records
          </div>
        </div>
      </div>

      {/* Transaction Feed */}
      <div className="pt-4">
        {recentTransactions.length > 0 ? (
          <div className="divide-y divide-white dark:divide-stone-800">
            {recentTransactions.map((sale, index) => {
              const matchedGoat = goats.find(g => {
                const target = (sale.goat_id || '').trim().toUpperCase();
                return (
                  g.tag_number.toUpperCase() === target ||
                  g.id === sale.goat_id ||
                  (g.name && g.name.trim().toUpperCase() === target)
                );
              });

              return (
                <div
                  key={sale.id || index}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-100/70 dark:hover:bg-stone-800/40 px-2 rounded-xl transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-stone-100 dark:bg-stone-800 text-black dark:text-white flex items-center justify-center font-mono font-bold text-xs shrink-0 mt-0.5">
                      #{index + 1}
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-black dark:text-white font-mono text-sm">
                          {sale.goat_id}
                        </span>
                        {matchedGoat?.name && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-stone-100 dark:bg-stone-800 text-black dark:text-white border border-stone-200 dark:border-stone-700">
                            <Tag className="w-2.5 h-2.5" />
                            {matchedGoat.name}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
                          <CheckCircle2 className="w-3 h-3 text-stone-500" />
                          Sold
                        </span>
                        {matchedGoat && (
                          <span className="text-xs text-stone-500 dark:text-stone-400">
                            • {matchedGoat.breed} ({matchedGoat.gender})
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-stone-500 dark:text-stone-400">
                        <span className="flex items-center gap-1">
                          <User className="w-3 h-3 text-stone-400" />
                          Buyer: <strong className="text-stone-700 dark:text-stone-300 font-medium">{sale.buyer_name || 'Private Client'}</strong>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-stone-400" />
                          {sale.sale_date || 'Recent'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {(() => {
                    const buyingPrice = Number(sale.purchase_price ?? matchedGoat?.purchase_price ?? 0);
                    const sellingPrice = Number(sale.price) || 0;
                    const netProfit = sale.profit_loss != null ? Number(sale.profit_loss) : sellingPrice - buyingPrice;
                    return (
                      <div className="sm:text-right flex sm:flex-col justify-between items-center sm:items-end gap-1">
                        <div className="text-sm font-black text-black dark:text-white font-mono">
                          Selling: {formatCurrency(sellingPrice)}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] font-mono">
                          <span className="text-stone-500 dark:text-stone-400">
                            Buying: {formatCurrency(buyingPrice)}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full font-bold text-[10px] ${
                              netProfit >= 0
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            }`}
                          >
                            Net: {netProfit >= 0 ? '+' : '-'}{formatCurrency(Math.abs(netProfit))}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="py-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-stone-100 dark:bg-stone-800 text-stone-400 flex items-center justify-center mx-auto">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
                No Sales Recorded Yet
              </p>
              <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto mt-0.5">
                When you record a goat sale or revenue, the animal will automatically update its status to <strong>Sold</strong> in your herd records.
              </p>
            </div>
            {onOpenAddSale && (
              <button
                type="button"
                onClick={onOpenAddSale}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register First Goat Sale</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
