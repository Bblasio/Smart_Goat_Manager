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
  variant?: 'default' | 'brand' | 'emerald' | 'purple' | 'amber' | 'blue' | 'rose';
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
  // Theme Spec styles: clean card surface with subtle emerald-tinted border
  let variantStyles = 'bg-white dark:bg-[#131F1A] border-emerald-200/85 dark:border-emerald-800/60 text-[#1F1F1D] dark:text-[#F1F0EA]';
  let defaultIconBg = 'bg-[#DCF3E7] dark:bg-[#04342C] text-[#059669] dark:text-[#34D399]';
  let labelColor = 'text-[#0B6B50] dark:text-[#6EE7B7]';
  let footerDivider = 'border-emerald-100 dark:border-emerald-900/50';

  // Strict anti-AI & brand green specification: replace purple with rich brand green
  if (variant === 'purple' || variant === 'emerald' || variant === 'brand') {
    variantStyles = 'bg-gradient-to-br from-emerald-50/90 via-white to-emerald-50/50 dark:from-[#042E23] dark:via-[#111E19] dark:to-[#07291F] border-emerald-300/90 dark:border-emerald-700/70 text-[#1F1F1D] dark:text-[#F1F0EA]';
    defaultIconBg = 'bg-[#DCF3E7] dark:bg-[#04342C] text-[#059669] dark:text-[#34D399]';
    labelColor = 'text-[#065F46] dark:text-[#34D399]';
  } else if (variant === 'amber') {
    variantStyles = 'bg-amber-50/40 dark:bg-[#1F1B13] border-amber-200/80 dark:border-amber-800/50 text-[#1F1F1D] dark:text-[#F1F0EA]';
    defaultIconBg = 'bg-[#FAEEDA] dark:bg-[#412402] text-[#854F0B] dark:text-[#EF9F27]';
    labelColor = 'text-[#854F0B] dark:text-[#EF9F27]';
    footerDivider = 'border-amber-200/60 dark:border-amber-900/40';
  } else if (variant === 'rose') {
    variantStyles = 'bg-rose-50/40 dark:bg-[#211517] border-rose-200/80 dark:border-rose-800/50 text-[#1F1F1D] dark:text-[#F1F0EA]';
    defaultIconBg = 'bg-[#FCEBEB] dark:bg-[#501313] text-[#A32D2D] dark:text-[#F09595]';
    labelColor = 'text-[#A32D2D] dark:text-[#F09595]';
    footerDivider = 'border-rose-200/60 dark:border-rose-900/40';
  } else if (variant === 'blue') {
    variantStyles = 'bg-white dark:bg-[#131F1A] border-emerald-200/85 dark:border-emerald-800/60 text-[#1F1F1D] dark:text-[#F1F0EA]';
    defaultIconBg = 'bg-[#DCF3E7] dark:bg-[#04342C] text-[#059669] dark:text-[#34D399]';
    labelColor = 'text-[#0B6B50] dark:text-[#6EE7B7]';
  }

  const isClickable = Boolean(onClick);

  return (
    <div
      id={id}
      onClick={onClick}
      role={isClickable ? 'button' : undefined}
      tabIndex={isClickable ? 0 : undefined}
      onKeyDown={isClickable ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick?.(); } } : undefined}
      className={`group relative rounded-xl border p-3 sm:p-3.5 shadow-2xs transition-colors flex flex-col justify-between ${variantStyles} ${
        isClickable
          ? 'cursor-pointer hover:border-emerald-600 dark:hover:border-emerald-400 hover:shadow-xs'
          : ''
      } ${className}`}
    >
      <div>
        {/* Top Header: Small Label (12–13px, 500) */}
        <div className="flex items-center justify-between mb-1.5">
          <span
            className={`text-[12px] sm:text-[13px] font-semibold leading-[1.4] ${labelColor}`}
          >
            {label}
          </span>
          {badge && <div className="ml-auto">{badge}</div>}
        </div>

        {/* Big Stat Number: 28–32px, 600–700, tabular figures */}
        <div className="flex items-baseline gap-1.5 flex-wrap">
          <span className="text-[28px] sm:text-[30px] font-bold leading-[1.15] font-mono tabular-nums text-[#0F241D] dark:text-[#F1F0EA]">
            {value}
          </span>
          {unit && (
            <span className="text-xs sm:text-sm font-medium text-[#526D62] dark:text-[#86A396]">
              {unit}
            </span>
          )}
        </div>

        {/* Optional subtext: 13–14px, 400–500 */}
        {subtext && (
          <div className="mt-1 text-[13px] sm:text-sm font-normal leading-[1.4] text-[#4B6359] dark:text-[#A3BEB2]">
            {subtext}
          </div>
        )}
      </div>

      {/* Optional Card Footer: 14px, 400–500 */}
      {footer && (
        <div className={`mt-3 pt-2.5 border-t ${footerDivider} text-sm font-normal leading-[1.5]`}>
          {footer}
        </div>
      )}
    </div>
  );
};
