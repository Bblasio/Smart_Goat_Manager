import React, { useEffect, useState } from 'react';

export interface TopProgressBarProps {
  isActive: boolean;
}

/**
 * Global top-of-viewport progress bar.
 * Smoothly trickles from 0% to 88% while active, then completes to 100% and fades out.
 */
export const TopProgressBar: React.FC<TopProgressBarProps> = ({ isActive }) => {
  const [visible, setVisible] = useState(isActive);
  const [progress, setProgress] = useState(isActive ? 15 : 0);

  useEffect(() => {
    let trickleInterval: ReturnType<typeof setInterval> | null = null;
    let hideTimeout: ReturnType<typeof setTimeout> | null = null;

    if (isActive) {
      setVisible(true);
      setProgress(prev => (prev > 15 && prev < 95 ? prev : 18));
      trickleInterval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 88) return prev;
          const step = Math.max(1.5, (90 - prev) * 0.18);
          return Math.min(88, +(prev + step).toFixed(1));
        });
      }, 220);
    } else if (visible) {
      setProgress(100);
      hideTimeout = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 320);
    }

    return () => {
      if (trickleInterval) clearInterval(trickleInterval);
      if (hideTimeout) clearTimeout(hideTimeout);
    };
  }, [isActive, visible]);

  if (!visible) return null;

  return (
    <div
      role="progressbar"
      aria-label="Loading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
      className="no-print fixed top-0 left-0 right-0 h-[3px] z-[100] bg-stone-200/40 dark:bg-stone-800/40 pointer-events-none overflow-hidden"
    >
      <div
        className="h-full bg-gradient-to-r from-emerald-600 via-emerald-400 to-teal-300 transition-[width,opacity] duration-200 ease-out shadow-[0_0_8px_rgba(16,185,129,0.55)]"
        style={{
          width: `${progress}%`,
          opacity: progress >= 100 ? 0 : 1,
        }}
      />
    </div>
  );
};

export interface ProgressBarProps {
  value: number;
  max?: number;
  label?: string;
  showPercentage?: boolean;
  indeterminate?: boolean;
  size?: 'sm' | 'md';
  trackClassName?: string;
  barClassName?: string;
  className?: string;
}

/**
 * Reusable determinate (or indeterminate) linear progress bar.
 */
export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  max = 100,
  label,
  showPercentage = false,
  indeterminate = false,
  size = 'md',
  trackClassName = 'bg-stone-200 dark:bg-stone-800',
  barClassName = 'bg-emerald-600 dark:bg-emerald-500',
  className = '',
}) => {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(100, Math.max(0, (value / safeMax) * 100));
  const heightClass = size === 'sm' ? 'h-1.5' : 'h-2';

  return (
    <div className={`w-full ${className}`}>
      {(label || showPercentage) && (
        <div className="flex items-center justify-between text-xs font-medium text-stone-600 dark:text-stone-400 mb-1">
          {label && <span>{label}</span>}
          {showPercentage && !indeterminate && <span>{Math.round(clamped)}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label || 'Progress'}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={indeterminate ? undefined : Math.round(value)}
        className={`w-full rounded-full overflow-hidden ${heightClass} ${trackClassName}`}
      >
        {indeterminate ? (
          <div
            className={`h-full rounded-full ${barClassName}`}
            style={{ animation: 'indeterminate 1.4s infinite ease-in-out' }}
          />
        ) : (
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${barClassName}`}
            style={{ width: `${clamped}%` }}
          />
        )}
      </div>
    </div>
  );
};
