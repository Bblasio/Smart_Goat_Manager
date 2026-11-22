import React, { useMemo } from 'react';
import { useFarm } from '../context/FarmContext';
import { CheckCircle2, Milk, PieChart as PieIcon, Sprout } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';

interface KidNurseryWidgetProps {
  onNavigateToRecords?: () => void;
  onNavigateToBreeding?: () => void;
}

export const KidNurseryWidget: React.FC<KidNurseryWidgetProps> = ({
  onNavigateToRecords,
}) => {
  const { kidGrowthRecords } = useFarm();

  const {
    totalKidsCount,
    femaleKidsCount,
    maleKidsCount,
    femalePct,
    malePct,
    nursingCount,
    weanedCount,
    genderChartData,
  } = useMemo(() => {
    const total = kidGrowthRecords.length;
    const females = kidGrowthRecords.filter(k => k.gender === 'Female').length;
    const males = kidGrowthRecords.filter(k => k.gender === 'Male').length;
    const nursing = kidGrowthRecords.filter(k => k.status === 'Nursing').length;
    const weaned = kidGrowthRecords.filter(k => k.status === 'Weaned').length;

    const fPct = total > 0 ? Math.round((females / total) * 100) : 0;
    const mPct = total > 0 ? Math.round((males / total) * 100) : 0;

    const chartData = [
      { name: 'Female (Doe)', value: females, color: '#059669' },
      { name: 'Male (Buck)', value: males, color: '#0284c7' },
    ].filter(d => d.value > 0);

    return {
      totalKidsCount: total,
      femaleKidsCount: females,
      maleKidsCount: males,
      femalePct: fPct,
      malePct: mPct,
      nursingCount: nursing,
      weanedCount: weaned,
      genderChartData: chartData,
    };
  }, [kidGrowthRecords]);

  return (
    <div
      id="widget-kid-nursery"
      className="bg-white dark:bg-[#131F1A] border border-stone-200/80 dark:border-stone-800 rounded-2xl p-5 sm:p-6 shadow-xs transition-colors"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x divide-stone-200/80 dark:divide-stone-800 gap-6 md:gap-0">
        {/* Left: Kids Gender Distribution (Sex Ratio) */}
        <div className="md:pr-6">
          <div className="flex items-center gap-2 mb-4">
            <PieIcon className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h4 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white tracking-tight">
              Kids Gender Distribution (Sex Ratio)
            </h4>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-7">
            {/* Donut Chart with Centered Total */}
            <div className="relative w-36 h-36 shrink-0 flex items-center justify-center">
              {genderChartData.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={genderChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={44}
                        outerRadius={66}
                        startAngle={90}
                        endAngle={-270}
                        stroke="none"
                        dataKey="value"
                      >
                        {genderChartData.map((entry, index) => (
                          <Cell key={`kid-gender-cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#03261E',
                          color: '#fff',
                          borderRadius: '10px',
                          fontSize: '12px',
                          border: '1px solid rgba(255, 255, 255, 0.15)',
                        }}
                        formatter={(val: any, name: any) => [
                          `${val} kids (${totalKidsCount > 0 ? Math.round((Number(val) / totalKidsCount) * 100) : 0}%)`,
                          name,
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-2xl font-extrabold text-stone-900 dark:text-white leading-none">
                      {totalKidsCount}
                    </span>
                    <span className="text-xs font-medium text-stone-500 dark:text-stone-400 mt-0.5">
                      Kids
                    </span>
                  </div>
                </>
              ) : (
                <div className="w-32 h-32 rounded-full border-[14px] border-stone-100 dark:border-stone-800 flex flex-col items-center justify-center">
                  <span className="text-xl font-extrabold text-stone-900 dark:text-white leading-none">0</span>
                  <span className="text-xs text-stone-400 mt-0.5">Kids</span>
                </div>
              )}
            </div>

            {/* Clean Inline Legend */}
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-sm bg-[#059669] shrink-0" />
                <span className="font-medium text-stone-800 dark:text-stone-200">
                  Female (Doe): <span className="font-semibold text-stone-900 dark:text-white">{femaleKidsCount}</span> ({femalePct}%)
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-3.5 h-3.5 rounded-sm bg-[#0284c7] shrink-0" />
                <span className="font-medium text-stone-800 dark:text-stone-200">
                  Male (Buck): <span className="font-semibold text-stone-900 dark:text-white">{maleKidsCount}</span> ({malePct}%)
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Nursery Status */}
        <div className="md:pl-6 flex flex-col justify-center">
          <div className="flex items-center gap-2 mb-4">
            <Sprout className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <h4 className="text-sm sm:text-base font-bold text-stone-900 dark:text-white tracking-tight">
              Nursery Status
            </h4>
          </div>

          <div className="space-y-2.5">
            <div
              onClick={onNavigateToRecords}
              className={`px-4 py-3.5 rounded-xl bg-stone-50/90 dark:bg-stone-900/50 border border-stone-100 dark:border-stone-800 flex items-center justify-between transition-colors ${
                onNavigateToRecords ? 'hover:bg-stone-100/80 dark:hover:bg-stone-800/70 cursor-pointer' : ''
              }`}
            >
              <div className="flex items-center gap-3">
                <Milk className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="text-sm sm:text-base font-medium text-stone-800 dark:text-stone-200">
                  Nursing Kids
                </span>
              </div>
              <span className="text-lg sm:text-xl font-bold text-stone-900 dark:text-white tabular-nums">
                {nursingCount}
              </span>
            </div>

            <div
              onClick={onNavigateToRecords}
              className={`px-4 py-3.5 rounded-xl bg-stone-50/90 dark:bg-stone-900/50 border border-stone-100 dark:border-stone-800 flex items-center justify-between transition-colors ${
                onNavigateToRecords ? 'hover:bg-stone-100/80 dark:hover:bg-stone-800/70 cursor-pointer' : ''
              }`}
            >
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="text-sm sm:text-base font-medium text-stone-800 dark:text-stone-200">
                  Weaned Kids
                </span>
              </div>
              <span className="text-lg sm:text-xl font-bold text-stone-900 dark:text-white tabular-nums">
                {weanedCount}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
