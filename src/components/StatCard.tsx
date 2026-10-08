import React from 'react';

  export interface StatCardProps {
  id?: string;
  label: string;
  value: string | number;
  unit?: string;
  subtext?: React.ReactNode;
  icon?: React.ReactNode;
  iconBgColor?: string;
  badge?: React.ReactNode;
  onClick?: () => void;
  className?: string;
  variant?: 'default' | 'brand' | 'emerald' | 'purple' | 'amber' | 'blue' | 'rose' | 'teal' | 'indigo';
  footer?: React.ReactNode;
}

export const StatCard: React.FC<StatCardProps> = ({
  id,
  label,
  value,
  unit,
  subtext,
  icon,
  iconBgColor,
  badge,
  onClick,
  className = '',
  variant = 'default',
  footer,
}) => {
  // Colored badge cards with distinct surface tints, borders, and high-contrast text in both Light and Dark mode
  let variantStyles = 'bg-emerald-50/60 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/80 text-stone-900 dark:text-stone-100';
  let defaultIconBg = 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300';
  let labelColor = 'text-emerald-800 dark:text-emerald-300';
  let valueColor = 'text-stone-900 dark:text-white';

  if (variant === 'emerald' || variant === 'brand') {
    variantStyles = 'bg-emerald-50/80 dark:bg-emerald-950/45 border-emerald-200 dark:border-emerald-800 text-stone-900 dark:text-stone-100';
    defaultIconBg = 'bg-emerald-100 dark:bg-emerald-900/80 text-emerald-700 dark:text-emerald-300';
    labelColor = 'text-emerald-800 dark:text-emerald-300';
    valueColor = 'text-emerald-950 dark:text-emerald-100';
  } else if (variant === 'purple' || variant === 'indigo') {
    variantStyles = 'bg-indigo-50/80 dark:bg-indigo-950/45 border-indigo-200 dark:border-indigo-800 text-stone-900 dark:text-stone-100';
    defaultIconBg = 'bg-indigo-100 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300';
    labelColor = 'text-indigo-800 dark:text-indigo-300';
    valueColor = 'text-indigo-950 dark:text-indigo-100';
  } else if (variant === 'amber') {
    variantStyles = 'bg-amber-50/80 dark:bg-amber-950/45 border-amber-200 dark:border-amber-800 text-stone-900 dark:text-stone-100';
    defaultIconBg = 'bg-amber-100 dark:bg-amber-900/80 text-amber-800 dark:text-amber-300';
    labelColor = 'text-amber-800 dark:text-amber-300';
    valueColor = 'text-amber-950 dark:text-amber-100';
  } else if (variant === 'rose') {
    variantStyles = 'bg-rose-50/80 dark:bg-rose-950/45 border-rose-200 dark:border-rose-800 text-stone-900 dark:text-stone-100';
    defaultIconBg = 'bg-rose-100 dark:bg-rose-900/80 text-rose-700 dark:text-rose-300';
    labelColor = 'text-rose-800 dark:text-rose-300';
    valueColor = 'text-rose-950 dark:text-rose-100';
  } else if (variant === 'blue' || variant === 'teal') {
    variantStyles = 'bg-sky-50/80 dark:bg-sky-950/45 border-sky-200 dark:border-sky-800 text-stone-900 dark:text-stone-100';
    defaultIconBg = 'bg-sky-100 dark:bg-sky-900/80 text-sky-700 dark:text-sky-300';
    labelColor = 'text-sky-800 dark:text-sky-300';
    valueColor = 'text-sky-950 dark:text-sky-100';
  }

  const isClickable = Boolean(onClick);

  return (
    <div
      id={id}
      onClick={onClick}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={isClickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); } } : undefined}
      className={`group relative rounded-xl border p-3 sm:p-3.5 shadow-2xs transition-all flex flex-col justify-between ${variantStyles} ${
        isClickable
          ? 'cursor-pointer hover:shadow-md hover:border-[#0F6E56] dark:hover:border-[#5DCAA5]'
          : ''
      } ${className}`}
    >
      <div>
        {/* Top Header: Small Label (12–13px, 600) + Icon */}
        <div className="flex items-center justify-between mb-1.5">
          <span
            className={`text-[12px] sm:text-[13px] font-semibold leading-[1.4] ${labelColor}`}
          >
            {label}
          </span>
          {badge && <div className="ml-auto mr-2">{badge}</div>}
          {icon && (
            <div
              className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                iconBgColor || defaultIconBg
              }`}
            >
              {icon}
            </div>
          )}
        </div>

        {/* Big Stat Number: 28–32px, 600–700, tabular figures */}
        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span className={`text-[28px] sm:text-[30px] font-bold leading-[1.15] font-mono tabular-nums ${valueColor}`}>
            {value}
          </span>
          {unit && (
            <span className="text-xs sm:text-sm font-medium text-[#8A897F] dark:text-[#7C7A72]">
              {unit}
            </span>
          )}
        </div>

        {/* Optional subtext: 13–14px, 400–500 */}
        {subtext && (
          <div className="mt-1 text-[13px] sm:text-sm font-normal leading-[1.4] text-[#5F5E5A] dark:text-[#B4B2A9]">
            {subtext}
          </div>
        )}
      </div>

      {/* Optional Card Footer: 14px, 400–500 */}
      {footer && (
        <div className="mt-3 pt-2.5 border-t border-[#E3E1D8] dark:border-[#33322E] text-sm font-normal leading-[1.5]">
          {footer}
        </div>
      )}
    </div>
  );
};
