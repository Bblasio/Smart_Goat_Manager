import React, { useRef, useState } from 'react';
import { ArrowDown, Loader2 } from 'lucide-react';

export interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}

const THRESHOLD_PX = 64;
const MAX_PULL_PX = 96;

/**
 * Touch-friendly Pull-to-Refresh wrapper that triggers onRefresh when pulled down
 * while the viewport and enclosing scroll containers are at scroll top.
 */
export const PullToRefresh: React.FC<PullToRefreshProps> = ({
  onRefresh,
  disabled = false,
  children,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const isTrackingRef = useRef(false);

  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const isAtScrollTop = (target: EventTarget | null): boolean => {
    if (window.scrollY > 2) return false;
    let el = target as HTMLElement | null;
    while (el && el !== containerRef.current) {
      if (el.scrollTop > 2) return false;
      el = el.parentElement;
    }
    if (containerRef.current && containerRef.current.scrollTop > 2) return false;
    return true;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled || isRefreshing || e.touches.length !== 1) return;
    if (!isAtScrollTop(e.target)) return;
    startYRef.current = e.touches[0].clientY;
    startXRef.current = e.touches[0].clientX;
    isTrackingRef.current = true;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!isTrackingRef.current || startYRef.current === null || startXRef.current === null) return;
    if (disabled || isRefreshing) return;

    const currentY = e.touches[0].clientY;
    const currentX = e.touches[0].clientX;
    const deltaY = currentY - startYRef.current;
    const deltaX = Math.abs(currentX - startXRef.current);

    // Abort if scrolling up or horizontal swipe
    if (deltaY <= 0 || (deltaY < 16 && deltaX > deltaY)) {
      if (deltaY <= 0) {
        setPullDistance(0);
      }
      return;
    }

    // Rubber-band dampening
    const damped = Math.min(MAX_PULL_PX, deltaY * 0.48);
    setPullDistance(damped);
  };

  const handleTouchEnd = async () => {
    if (!isTrackingRef.current) return;
    isTrackingRef.current = false;
    startYRef.current = null;
    startXRef.current = null;

    if (pullDistance >= THRESHOLD_PX && !isRefreshing && !disabled) {
      setIsRefreshing(true);
      setPullDistance(56);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }
  };

  const isReady = pullDistance >= THRESHOLD_PX;
  const showIndicator = pullDistance > 6 || isRefreshing;

  return (
    <div
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className={`relative ${className}`}
    >
      {/* Pull-to-Refresh Indicator */}
      <div
        aria-live="polite"
        className="no-print overflow-hidden flex items-center justify-center transition-[height,opacity] duration-200 ease-out select-none"
        style={{
          height: isRefreshing ? 56 : Math.round(pullDistance),
          opacity: showIndicator ? 1 : 0,
        }}
      >
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs text-xs font-semibold text-stone-700 dark:text-stone-200">
          {isRefreshing ? (
            <>
              <Loader2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 animate-spin-calibrated shrink-0" />
              <span>Refreshing farm records...</span>
            </>
          ) : (
            <>
              <ArrowDown
                className={`w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 transition-transform duration-200 shrink-0 ${
                  isReady ? 'rotate-180' : 'rotate-0'
                }`}
              />
              <span>{isReady ? 'Release to refresh' : 'Pull down to refresh'}</span>
            </>
          )}
        </div>
      </div>

      {children}
    </div>
  );
};
