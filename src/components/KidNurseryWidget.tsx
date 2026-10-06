import React, { useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import {
  PawPrint,
  TrendingUp,
  AlertTriangle,
  ChevronRight,
  Scale,
  Calendar,
  Wheat,
  PieChart as PieIcon,
  Tag
} from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';

interface KidNurseryWidgetProps {
  onNavigateToRecords?: () => void;
  onNavigateToBreeding?: () => void;
}

export const KidNurseryWidget: React.FC<KidNurseryWidgetProps> = ({
  onNavigateToRecords,
  onNavigateToBreeding,
}) => {
  const { kidGrowthRecords } = useFarm();

  // Active nursing / young kids
  const nursingKids = useMemo(() => {
    return kidGrowthRecords.filter(k => k.status === 'Nursing');
  }, [kidGrowthRecords]);

  const allKids = useMemo(() => {
    return kidGrowthRecords;
  }, [kidGrowthRecords]);

  // Kids Gender Distribution Breakdown
  const maleKids = useMemo(() => allKids.filter(k => k.gender === 'Male'), [allKids]);
  const femaleKids = useMemo(() => allKids.filter(k => k.gender === 'Female'), [allKids]);
  const maleKidsCount = maleKids.length;
  const femaleKidsCount = femaleKids.length;
  const totalKidsCount = allKids.length;

  const malePct = totalKidsCount > 0 ? Math.round((maleKidsCount / totalKidsCount) * 100) : 0;
  const femalePct = totalKidsCount > 0 ? Math.round((femaleKidsCount / totalKidsCount) * 100) : 0;

  const nursingMaleCount = maleKids.filter(k => k.status === 'Nursing').length;
  const nursingFemaleCount = femaleKids.filter(k => k.status === 'Nursing').length;
  const weanedMaleCount = maleKids.filter(k => k.status === 'Weaned').length;
  const weanedFemaleCount = femaleKids.filter(k => k.status === 'Weaned').length;

  const genderChartData = useMemo(() => [
    { name: 'Female Kids (Doe)', value: femaleKidsCount, color: '#10b981' },
    { name: 'Male Kids (Buck)', value: maleKidsCount, color: '#3b82f6' },
  ].filter(d => d.value > 0), [femaleKidsCount, maleKidsCount]);

  // Calculate Flock Average Daily Gain (ADG)
  const stats = useMemo(() => {
    const today = new Date();
    
    // Kids with calculated ADG
    const adgValues: number[] = [];
    const creepAlerts = [];
    const highGainers = [];
    const weaningDueSoon = [];

    for (const kid of allKids) {
      // Calculate age
      const dob = new Date(kid.dob);
      const diffTime = today.getTime() - dob.getTime();
      const ageDays = Math.max(1, Math.floor(diffTime / (1000 * 60 * 60 * 24)));
      
      const birthWeight = Number(kid.birth_weight_kg) || 3.5;
      const latestWeight = Number(kid.weaning_weight_kg || kid.thirty_day_weight_kg || birthWeight);
      
      let effectiveAdg = kid.adg_grams_per_day || 0;
      if (!effectiveAdg && ageDays > 0 && latestWeight > birthWeight) {
        effectiveAdg = Math.round(((latestWeight - birthWeight) / ageDays) * 1000);
      }

      if (effectiveAdg > 0) {
        adgValues.push(effectiveAdg);
      }

      // Check creep feed threshold (< 140 g/day)
      if (kid.status === 'Nursing' && effectiveAdg > 0 && effectiveAdg < 140) {
        creepAlerts.push(kid);
      } else if (effectiveAdg >= 180) {
        highGainers.push(kid);
      }

      // Weaning milestone (90 days standard)
      if (kid.status === 'Nursing') {
        const daysUntilWeaning = 90 - ageDays;
        if (daysUntilWeaning <= 15) {
          weaningDueSoon.push({ kid, ageDays, daysUntilWeaning });
        }
      }
    }

    const averageAdg = adgValues.length > 0 
      ? Math.round(adgValues.reduce((a, b) => a + b, 0) / adgValues.length)
      : 0;

    return {
      averageAdg,
      nursingCount: nursingKids.length,
      weanedCount: allKids.filter(k => k.status === 'Weaned').length,
      creepAlerts,
      highGainersCount: highGainers.length,
      weaningDueSoon,
    };
  }, [allKids, nursingKids]);

  return (
    <div
      id="widget-kid-nursery"
      className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs transition-colors space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041] flex items-center justify-center shrink-0">
            <PawPrint className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-base font-bold text-stone-900 dark:text-white">
                Kid Nursery &amp; Gender Demographics
              </h4>
              <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-[#E7F4EE] dark:bg-[#04342C] text-[#0F6E56] dark:text-[#5DCAA5] border border-[#C3E6D6] dark:border-[#085041]">
                {totalKidsCount} Total Kids ({stats.nursingCount} Nursing)
              </span>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Nursery progress, sex ratio demographics, and daily growth rate benchmarks
            </p>
          </div>
        </div>

        {onNavigateToRecords && (
          <button
            type="button"
            id="btn-nursery-records"
            onClick={onNavigateToRecords}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-xs font-semibold transition-colors cursor-pointer"
          >
            <span>Full Kids Registry</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Flock Average ADG */}
        <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/70 dark:border-stone-700/60">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>Mean ADG</span>
            <Scale className="w-3.5 h-3.5 text-teal-600" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-stone-900 dark:text-white font-mono">
              {stats.averageAdg}
            </span>
            <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">g / day</span>
          </div>
          <div className="text-[11px] mt-1 flex items-center gap-1">
            <span
              className={`font-semibold ${
                stats.averageAdg >= 160
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {stats.averageAdg >= 180 ? '⭐ Elite' : stats.averageAdg >= 160 ? '✓ On Target' : '⚠ Sub-Target'}
            </span>
            <span className="text-stone-400 text-[10px]">(≥160g/d)</span>
          </div>
        </div>

        {/* Total Female Kids */}
        <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/60">
          <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>Female Kids (Doe)</span>
            <span className="text-xs font-bold text-emerald-600">♀</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-emerald-900 dark:text-emerald-100 font-mono">
              {femaleKidsCount}
            </span>
            <span className="text-xs text-emerald-700 dark:text-emerald-300 font-medium font-mono">
              ({femalePct}%)
            </span>
          </div>
          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1">
            {nursingFemaleCount} nursing · {weanedFemaleCount} weaned
          </p>
        </div>

        {/* Total Male Kids */}
        <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-800/60">
          <div className="text-[11px] font-semibold text-blue-800 dark:text-blue-300 uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>Male Kids (Buck)</span>
            <span className="text-xs font-bold text-blue-600">♂</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-black text-blue-900 dark:text-blue-100 font-mono">
              {maleKidsCount}
            </span>
            <span className="text-xs text-blue-700 dark:text-blue-300 font-medium font-mono">
              ({malePct}%)
            </span>
          </div>
          <p className="text-[11px] text-blue-700 dark:text-blue-400 mt-1">
            {nursingMaleCount} nursing · {weanedMaleCount} weaned
          </p>
        </div>

        {/* Creep Feed Alerts */}
        <div className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200/70 dark:border-stone-700/60">
          <div className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider mb-1 flex items-center justify-between">
            <span>Creep Feed Alerts</span>
            <Wheat className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-stone-900 dark:text-white font-mono">
            {stats.creepAlerts.length}
          </div>
          <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1">
            {stats.creepAlerts.length > 0
              ? 'Kids < 140g/d needing supplement'
              : 'All kids meeting growth thresholds'}
          </p>
        </div>
      </div>

      {/* KIDS GENDER DISTRIBUTION GRAPH ROW */}
      <div className="p-4 sm:p-5 rounded-xl bg-stone-50/70 dark:bg-stone-850 border border-stone-200 dark:border-stone-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h5 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-white flex items-center gap-1.5">
              <PieIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Kids Gender Distribution (Sex Ratio)</span>
            </h5>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Breakdown of newborn &amp; nursery kid population by gender to plan future breeding replacement does vs meat bucks
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-stone-200/80 dark:bg-stone-800 text-stone-700 dark:text-stone-300 font-semibold">
              Sex Ratio: {femaleKidsCount > 0 ? (maleKidsCount / femaleKidsCount).toFixed(2) : maleKidsCount} ♂ : 1.0 ♀
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Donut Chart */}
          <div className="md:col-span-5 h-48 sm:h-52 w-full flex items-center justify-center">
            {genderChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={genderChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={75}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {genderChartData.map((entry, index) => (
                      <Cell key={`kid-gender-cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#1c1917',
                      color: '#fff',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                    formatter={(val: any, name: any) => [`${val} kids (${totalKidsCount > 0 ? Math.round((Number(val) / totalKidsCount) * 100) : 0}%)`, name]}
                  />
                  <Legend verticalAlign="bottom" height={32} iconType="circle" />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-xs text-stone-400 dark:text-stone-500 text-center py-8">
                No kid records registered yet.
              </div>
            )}
          </div>

          {/* Detailed Gender Breakdown Cards */}
          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Female Doe Kids Card */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-stone-900 border border-emerald-200 dark:border-emerald-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  Female Kids (Does)
                </span>
                <span className="font-mono text-xs font-black text-emerald-700 dark:text-emerald-400">
                  {femalePct}%
                </span>
              </div>
              <div className="text-2xl font-black text-stone-900 dark:text-white font-mono">
                {femaleKidsCount} <span className="text-xs font-medium text-stone-400">kids</span>
              </div>
              <div className="text-[11px] text-stone-600 dark:text-stone-300 space-y-0.5 pt-1 border-t border-stone-100 dark:border-stone-800">
                <div className="flex justify-between">
                  <span>Nursing:</span>
                  <span className="font-semibold font-mono">{nursingFemaleCount}</span>
                </div>
                <div className="flex justify-between">
                  <span>Weaned:</span>
                  <span className="font-semibold font-mono">{weanedFemaleCount}</span>
                </div>
                <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium pt-0.5">
                  ✓ Retain top gainers as future breeding does
                </div>
              </div>
            </div>

            {/* Male Buck Kids Card */}
            <div className="p-3.5 rounded-xl bg-white dark:bg-stone-900 border border-blue-200 dark:border-blue-800/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-800 dark:text-blue-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                  Male Kids (Bucks)
                </span>
                <span className="font-mono text-xs font-black text-blue-700 dark:text-blue-400">
                  {malePct}%
                </span>
              </div>
              <div className="text-2xl font-black text-stone-900 dark:text-white font-mono">
                {maleKidsCount} <span className="text-xs font-medium text-stone-400">kids</span>
              </div>
              <div className="text-[11px] text-stone-600 dark:text-stone-300 space-y-0.5 pt-1 border-t border-stone-100 dark:border-stone-800">
                <div className="flex justify-between">
                  <span>Nursing:</span>
                  <span className="font-semibold font-mono">{nursingMaleCount}</span>
                </div>
                <div className="flex justify-between">
                  <span>Weaned:</span>
                  <span className="font-semibold font-mono">{weanedMaleCount}</span>
                </div>
                <div className="text-[10px] text-blue-700 dark:text-blue-400 font-medium pt-0.5">
                  ✓ Select top for breeding buck or meat markets
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Creep Feeding Intervention Alert Banner if any */}
      {stats.creepAlerts.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <div className="font-bold">
              Creep Feeding Intervention Recommended ({stats.creepAlerts.map(k => k.kid_tag).join(', ')})
            </div>
            <p className="text-amber-800 dark:text-amber-300 text-[11px] leading-relaxed">
              These nursing kids are registering an ADG below 140 g/day. Provide separate creep pens with 18% crude protein starter pellets, legume fodder, and check doe lactation yield.
            </p>
          </div>
        </div>
      )}

      {/* Nursery Kids List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-bold text-stone-700 dark:text-stone-300 px-1">
          <span>Active Nursery Kids ({nursingKids.length})</span>
          <span className="text-[11px] text-stone-400 font-normal">Weights &amp; pedigree records</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {nursingKids.map(kid => {
            const today = new Date();
            const dob = new Date(kid.dob);
            const ageDays = Math.max(1, Math.floor((today.getTime() - dob.getTime()) / (1000 * 60 * 60 * 24)));
            const adg = kid.adg_grams_per_day || 0;
            const currentWt = kid.weaning_weight_kg || kid.thirty_day_weight_kg || kid.birth_weight_kg;

            return (
              <div
                key={kid.id}
                id={`kid-card-${kid.id}`}
                className="p-3.5 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-200/80 dark:border-stone-700/60 hover:border-teal-300 dark:hover:border-teal-700 transition-all flex flex-col justify-between space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${
                      kid.gender === 'Male'
                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    }`}>
                      {kid.gender === 'Male' ? '♂' : '♀'}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-stone-900 dark:text-white text-xs">
                          {kid.kid_tag}
                        </span>
                        {kid.kid_name && (
                          <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                            "{kid.kid_name}"
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-stone-400 truncate max-w-[140px]">
                        {kid.breed} • {ageDays}d old
                      </div>
                    </div>
                  </div>

                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold font-mono ${
                      adg >= 180
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : adg >= 140
                        ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    {adg > 0 ? `${adg} g/d` : 'No Weight Yet'}
                  </span>
                </div>

                {/* Pedigree Dam & Sire info */}
                {(kid.dam_tag || kid.sire_tag) && (
                  <div className="text-[10px] text-stone-500 dark:text-stone-400 flex items-center gap-2 font-mono">
                    <Tag className="w-3 h-3 text-stone-400" />
                    <span>Dam: {kid.dam_tag || '—'}</span>
                    <span>·</span>
                    <span>Sire: {kid.sire_tag || '—'}</span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 text-[11px] pt-1.5 border-t border-stone-200/60 dark:border-stone-700/60">
                  <div>
                    <span className="text-stone-400 text-[10px] block">Birth / Current Wt:</span>
                    <span className="font-bold text-stone-800 dark:text-stone-200 font-mono">
                      {kid.birth_weight_kg}kg → {currentWt}kg
                    </span>
                  </div>
                  <div>
                    <span className="text-stone-400 text-[10px] block">Target 90d Wt:</span>
                    <span className="font-bold text-stone-800 dark:text-stone-200 font-mono">
                      {kid.target_weaning_weight_kg || 18}kg
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

