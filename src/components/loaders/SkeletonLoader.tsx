import React from 'react';

export interface SkeletonProps {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = 'h-4 w-full rounded-md' }) => (
  <div
    aria-hidden="true"
    className={`bg-stone-200 dark:bg-stone-800 animate-shimmer ${className}`}
  />
);

export interface SkeletonCardProps {
  className?: string;
}

export const SkeletonCard: React.FC<SkeletonCardProps> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`p-4 sm:p-5 rounded-2xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 shadow-xs flex items-center justify-between gap-4 animate-shimmer ${className}`}
  >
    <div className="space-y-2 flex-1">
      <div className="h-3.5 w-28 bg-stone-200 dark:bg-stone-800 rounded" />
      <div className="h-7 w-20 bg-stone-300 dark:bg-stone-700 rounded-md" />
      <div className="h-3 w-36 bg-stone-100 dark:bg-stone-800/70 rounded" />
    </div>
    <div className="w-9 h-9 rounded-xl bg-stone-200 dark:bg-stone-800 shrink-0" />
  </div>
);

export interface SkeletonTableProps {
  rows?: number;
  className?: string;
}

export const SkeletonTable: React.FC<SkeletonTableProps> = ({ rows = 5, className = '' }) => (
  <div
    aria-hidden="true"
    className={`bg-white dark:bg-stone-900 border border-stone-200/90 dark:border-stone-800 rounded-3xl overflow-hidden shadow-xs ${className}`}
  >
    <div className="bg-stone-100/70 dark:bg-stone-800/60 px-6 py-3.5 border-b border-stone-200 dark:border-stone-700/80 flex items-center justify-between gap-4 animate-shimmer">
      <div className="h-4 w-28 bg-stone-300 dark:bg-stone-700 rounded-md" />
      <div className="h-4 w-24 bg-stone-300 dark:bg-stone-700 rounded-md" />
      <div className="h-4 w-24 bg-stone-300 dark:bg-stone-700 rounded-md hidden md:block" />
      <div className="h-4 w-20 bg-stone-300 dark:bg-stone-700 rounded-md hidden lg:block" />
      <div className="h-4 w-20 bg-stone-300 dark:bg-stone-700 rounded-md" />
    </div>
    <div className="divide-y divide-stone-100 dark:divide-stone-800">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="px-6 py-4 flex items-center justify-between gap-4 animate-shimmer">
          <div className="space-y-1.5 min-w-0">
            <div className="h-4 w-24 bg-stone-200 dark:bg-stone-800 rounded-md" />
            <div className="h-3 w-16 bg-stone-200/60 dark:bg-stone-800/60 rounded-md" />
          </div>
          <div className="h-6 w-20 bg-stone-200 dark:bg-stone-800 rounded-full" />
          <div className="h-4 w-20 bg-stone-200 dark:bg-stone-800 rounded-md hidden md:block" />
          <div className="h-4 w-16 bg-stone-200 dark:bg-stone-800 rounded-md hidden lg:block" />
          <div className="flex gap-2">
            <div className="w-8 h-8 rounded-lg bg-stone-200/80 dark:bg-stone-800" />
            <div className="w-8 h-8 rounded-lg bg-stone-200/80 dark:bg-stone-800" />
          </div>
        </div>
      ))}
    </div>
  </div>
);
